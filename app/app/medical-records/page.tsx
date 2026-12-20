import type { Metadata } from "next";

import { ClinicEmptyState } from "@/components/app/clinic-empty-state";
import { MedicalRecordsDashboard } from "@/components/medical-records/medical-records-dashboard";
import { getCurrentClinic } from "@/lib/clinic-access";
import { fetchMedicalRecordCard } from "@/lib/medical-records";
import { parseMedicalRecordsFilters } from "@/lib/validation/medical-records";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Medical Records" };

export default async function MedicalRecordsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const filters = parseMedicalRecordsFilters(raw);
  const printMode = raw.print === "1";

  const supabase = await createClient();
  const access = await getCurrentClinic(supabase);

  if (!access) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-secondary">Medical Records</h1>
          <p className="mt-1 text-sm text-text-secondary">Clinical patient records, visit history, and prescriptions.</p>
        </div>
        <ClinicEmptyState />
      </div>
    );
  }

  const [{ data: patientRows }, { data: clinicRow }] = await Promise.all([
    supabase
      .from("patient_directory")
      .select("id, name, patient_code, phone")
      .eq("clinic_id", access.clinic.id)
      .order("last_visit_at", { ascending: false, nullsFirst: false })
      .order("name", { ascending: true })
      .limit(100),
    supabase
      .from("clinics")
      .select("name, phone, email, address, doctor_name")
      .eq("id", access.clinic.id)
      .maybeSingle(),
  ]);

  const patientOptions = (patientRows ?? []).map((p) => ({
    id: p.patient_code ?? p.id,
    label: `${p.name}${p.patient_code ? ` (${p.patient_code})` : ""}${p.phone ? ` · ${p.phone}` : ""}`,
  }));

  const card = await fetchMedicalRecordCard(supabase, access.clinic.id, access.clinic.timezone, filters);

  return (
    <div data-app-wide className="space-y-6">
      <MedicalRecordsDashboard
        card={card}
        filters={filters}
        patients={patientOptions}
        clinic={{
          name: clinicRow?.name ?? access.clinic.name,
          phone: clinicRow?.phone ?? access.clinic.phone ?? null,
          email: clinicRow?.email ?? access.clinic.email ?? null,
          address: clinicRow?.address ?? access.clinic.address ?? null,
          doctorName: clinicRow?.doctor_name ?? access.clinic.doctor_name ?? null,
        }}
        printMode={printMode}
        selectedVisitId={typeof raw.visit === "string" ? raw.visit : null}
      />
    </div>
  );
}
