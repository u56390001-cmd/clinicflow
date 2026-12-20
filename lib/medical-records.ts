import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { calculateBMI, formatBloodPressure } from "@/lib/patient-record";
import { clinicDayRangeUtc } from "@/lib/time";
import type { MedicalRecordsFilters } from "@/lib/validation/medical-records";
import type {
  Database,
  MedicalHistory,
  PatientDirectoryRow,
  PatientLabResult,
  PatientMedication,
  Prescription,
  Visit,
  Vitals,
} from "@/types/database";

type TypedClient = SupabaseClient<Database>;

export type MedicalRecordVisitRow = Visit & {
  doctor_name: string | null;
  reason: string | null;
  diagnosis: string | null;
  medication_summary: string | null;
  remarks: string | null;
  result_of_pregnancy: string | null;
};

export type MedicalRecordCard = {
  patient: PatientDirectoryRow | null;
  vitals: Vitals | null;
  majorProblems: MedicalHistory[];
  medicalHistory: MedicalHistory[];
  chronicMedications: PatientMedication[];
  labResults: PatientLabResult[];
  lastVisit: MedicalRecordVisitRow | null;
  visits: MedicalRecordVisitRow[];
  visitOptions: { id: string; label: string }[];
  abnormalOnlyCount: number;
};

const EMPTY: MedicalRecordCard = {
  patient: null,
  vitals: null,
  majorProblems: [],
  medicalHistory: [],
  chronicMedications: [],
  labResults: [],
  lastVisit: null,
  visits: [],
  visitOptions: [],
  abnormalOnlyCount: 0,
};

const VISIT_SELECT = "id, clinic_id, appointment_id, patient_id, doctor_id, status, payment_status, token_number, queue_position, checked_in_at, consultation_started_at, completed_at, paused_at, paused_by_name, created_at, updated_at";

function medicineSummary(items: Prescription["medicines"] | null | undefined) {
  if (!items?.length) return null;
  const names = items.map((m) => m.name?.trim()).filter(Boolean);
  return names.length ? names.join(", ") : null;
}

function inDateRange(iso: string | null, from: string, to: string, timezone: string) {
  if (!iso) return false;
  if (from) {
    const start = clinicDayRangeUtc(from, timezone).startIso;
    if (iso < start) return false;
  }
  if (to) {
    const end = clinicDayRangeUtc(to, timezone).endIso;
    if (iso >= end) return false;
  }
  return true;
}

function hasAbnormal(results: PatientLabResult[]) {
  return results.some((r) => r.abnormal && r.abnormal !== "normal");
}

export function formatBmi(vitals: Vitals | null) {
  if (!vitals) return null;
  const { bmi, category } = calculateBMI(vitals.height, vitals.weight);
  if (bmi === null) return null;
  return { value: bmi.toFixed(1), category: category ?? "" };
}

export function vitalsBloodPressure(vitals: Vitals | null) {
  return vitals ? formatBloodPressure(vitals) : null;
}

export async function fetchMedicalRecordCard(
  supabase: TypedClient,
  clinicId: string,
  timezone: string,
  filters: MedicalRecordsFilters,
): Promise<MedicalRecordCard> {
  // Resolve selected patient: explicit id, or search match.
  let patient: PatientDirectoryRow | null = null;
  if (filters.patient) {
    const byId = await supabase
      .from("patient_directory")
      .select("*")
      .eq("clinic_id", clinicId)
      .or(`id.eq.${filters.patient},patient_code.eq.${filters.patient}`)
      .maybeSingle();
    patient = (byId.data as PatientDirectoryRow | null) ?? null;
  }
  if (!patient && filters.q) {
    const term = filters.q.replace(/[\\%_*(),.]/g, (c) => `\\${c}`);
    const found = await supabase
      .from("patient_directory")
      .select("*")
      .eq("clinic_id", clinicId)
      .or(`name.ilike.*${term}*,patient_code.ilike.*${term}*,phone.ilike.*${term}*,email.ilike.*${term}*`)
      .order("last_visit_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    patient = (found.data as PatientDirectoryRow | null) ?? null;
  }

  if (!patient) return EMPTY;

  const [visitsRes, vitalsRes, historyRes, medsRes, labsRes, rxRes, doctorsRes] = await Promise.all([
    supabase
      .from("visits")
      .select(VISIT_SELECT)
      .eq("clinic_id", clinicId)
      .eq("patient_id", patient.id)
      .order("checked_in_at", { ascending: false }),
    supabase
      .from("vitals")
      .select("*")
      .eq("clinic_id", clinicId)
      .order("recorded_at", { ascending: false })
      .limit(40),
    supabase
      .from("medical_history")
      .select("*")
      .eq("clinic_id", clinicId)
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("patient_medications")
      .select("*")
      .eq("clinic_id", clinicId)
      .eq("patient_id", patient.id)
      .in("status", ["active", "active_pending"])
      .order("created_at", { ascending: false }),
    supabase
      .from("patient_lab_results")
      .select("*")
      .eq("clinic_id", clinicId)
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("prescriptions")
      .select("id, visit_id, diagnosis, custom_diagnosis, chief_complaint, findings, medicines, created_at")
      .eq("clinic_id", clinicId)
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false }),
    supabase.from("doctors").select("id, name").eq("clinic_id", clinicId),
  ]);

  const visits = ((visitsRes.data as Visit[] | null) ?? []);
  const visitIds = new Set(visits.map((v) => v.id));
  const vitalsRows = ((vitalsRes.data as Vitals[] | null) ?? []).filter((v) => visitIds.has(v.visit_id));
  const vitalsByVisit = new Map(vitalsRows.map((v) => [v.visit_id, v]));
  const latestVitals = vitalsRows[0] ?? null;

  const prescriptions = ((rxRes.data as Array<Pick<Prescription, "id" | "visit_id" | "diagnosis" | "custom_diagnosis" | "chief_complaint" | "findings" | "medicines" | "created_at">> | null) ?? []);
  const rxByVisit = new Map(prescriptions.map((p) => [p.visit_id, p]));
  const doctors = new Map(((doctorsRes.data as Array<{id:string;name:string}> | null) ?? []).map((d) => [d.id, d.name]));

  const mappedVisits: MedicalRecordVisitRow[] = visits.map((v) => {
    const rx = rxByVisit.get(v.id);
    const diagnosis = (rx?.custom_diagnosis || rx?.diagnosis || "").trim() || null;
    const reason = (rx?.chief_complaint || "").trim() || null;
    const remarks = (rx?.findings || "").trim() || null;
    return {
      ...v,
      doctor_name: v.doctor_id ? doctors.get(v.doctor_id) ?? null : null,
      reason,
      diagnosis,
      medication_summary: medicineSummary(rx?.medicines),
      remarks,
      result_of_pregnancy: null,
    };
  });

  let filteredVisits = mappedVisits;
  if (filters.status !== "all") {
    filteredVisits = filteredVisits.filter((v) => v.status === filters.status);
  }
  if (filters.visitType !== "all") {
    filteredVisits = filteredVisits.filter((v) => v.status === filters.visitType);
  }
  if (filters.from || filters.to) {
    filteredVisits = filteredVisits.filter((v) => inDateRange(v.checked_in_at ?? v.created_at, filters.from, filters.to, timezone));
  }

  const labResults = ((labsRes.data as PatientLabResult[] | null) ?? []);
  const abnormalOnlyCount = labResults.filter((r) => r.abnormal && r.abnormal !== "normal").length;
  const filteredLabs = filters.abnormal === "abnormal"
    ? labResults.filter((r) => r.abnormal && r.abnormal !== "normal")
    : filters.abnormal === "normal"
      ? labResults.filter((r) => !r.abnormal || r.abnormal === "normal")
      : labResults;

  // If abnormal filter is active, only keep visits that have an abnormal-lab signal on record (patient-level proxy).
  if (filters.abnormal === "abnormal" && !hasAbnormal(labResults)) {
    filteredVisits = [];
  }

  const history = ((historyRes.data as MedicalHistory[] | null) ?? []);
  const majorProblems = history.filter((h) => ["chronic", "past_illnesses"].includes(h.category)).slice(0, 8);
  const medicalHistory = history.filter((h) => ["surgical", "hospitalization", "family", "social", "immunization"].includes(h.category)).slice(0, 8);

  const lastVisit = filteredVisits[0] ?? mappedVisits[0] ?? null;
  const lastVisitVitals = lastVisit ? vitalsByVisit.get(lastVisit.id) ?? latestVitals : latestVitals;

  return {
    patient,
    vitals: lastVisitVitals,
    majorProblems,
    medicalHistory,
    chronicMedications: ((medsRes.data as PatientMedication[] | null) ?? []).slice(0, 8),
    labResults: filteredLabs.slice(0, 8),
    lastVisit,
    visits: filteredVisits.slice(0, 12),
    visitOptions: mappedVisits.slice(0, 12).map((v) => ({
      id: v.id,
      label: `${(v.checked_in_at ?? v.created_at).slice(0, 10)} · ${v.status.replace(/_/g, " ")}`,
    })),
    abnormalOnlyCount,
  };
}

export function medicalRecordsExportRows(card: MedicalRecordCard) {
  return card.visits.map((v) => ({
    date: v.checked_in_at ?? v.created_at,
    status: v.status,
    reason: v.reason ?? "",
    diagnosis: v.diagnosis ?? "",
    medication: v.medication_summary ?? "",
    remarks: v.remarks ?? "",
    doctor: v.doctor_name ?? "",
  }));
}
