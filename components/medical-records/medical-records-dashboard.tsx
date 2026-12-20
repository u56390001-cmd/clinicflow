"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  FileClock,
  FlaskConical,
  HeartPulse,
  History,
  Pill,
  Printer,
  Stethoscope,
  UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MedicalRecordsToolbar } from "@/components/medical-records/medical-records-toolbar";
import { cn } from "@/lib/utils";
import { formatNaiveDate } from "@/lib/utils/datetime";
import type { MedicalRecordCard, MedicalRecordVisitRow } from "@/lib/medical-records";
import type { PatientDirectoryRow, PatientLabResult, PatientMedication } from "@/types/database";

type PatientOption = { id: string; label: string };

function fmtDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = value.slice(0, 10);
  return formatNaiveDate(d) || d;
}

function fmtDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fmtDate(value);
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function labelStatus(status: string) {
  if (status === "no_show") return "Aborted";
  if (status === "cancelled") return "Cancelled";
  if (status === "completed") return "Completed";
  if (status === "in_consultation") return "In consultation";
  if (status === "checked_in") return "Checked in";
  if (status === "waiting") return "Waiting";
  return "Scheduled";
}

function statusBadge(status: string) {
  if (status === "completed") return <Badge variant="success">Completed</Badge>;
  if (status === "no_show" || status === "cancelled") return <Badge variant="outline" className="border-text-muted/40 bg-app text-text-secondary">Aborted</Badge>;
  if (status === "in_consultation") return <Badge variant="info">In consultation</Badge>;
  return <Badge variant="warning">{labelStatus(status)}</Badge>;
}

function labTone(r: PatientLabResult) {
  if (r.abnormal === "critical") return { label: "CRITICAL", cls: "bg-status-destructive/10 text-status-destructive border-status-destructive/20", value: "text-status-destructive" };
  if (r.abnormal === "high") return { label: "HIGH", cls: "bg-status-warning/10 text-status-warning border-status-warning/20", value: "text-status-warning" };
  if (r.abnormal === "low") return { label: "LOW", cls: "bg-status-warning/10 text-status-warning border-status-warning/20", value: "text-status-warning" };
  return { label: "NORMAL", cls: "bg-status-success/10 text-status-success border-status-success/20", value: "text-text-primary" };
}

export function MedicalRecordsDashboard({
  card,
  filters,
  patients,
  clinic,
  printMode,
  selectedVisitId,
}: {
  card: MedicalRecordCard;
  filters: { q: string; patient: string; status: string; visitType: string; abnormal: string; from: string; to: string };
  patients: PatientOption[];
  clinic: { name: string; phone: string | null; email: string | null; address: string | null; doctorName: string | null };
  printMode: boolean;
  selectedVisitId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [medOpen, setMedOpen] = useState<PatientMedication | null>(null);
  const [visitOpen, setVisitOpen] = useState<MedicalRecordVisitRow | null>(null);
  const [vitalsOpen, setVitalsOpen] = useState(false);

  const selectedVisit = useMemo(() => {
    if (!card.lastVisit) return null;
    if (selectedVisitId) return card.visits.find((v) => v.id === selectedVisitId) ?? card.lastVisit;
    return card.lastVisit;
  }, [card.lastVisit, card.visits, selectedVisitId]);

  const printVisit = selectedVisit ?? card.lastVisit;

  function selectVisit(id: string) {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("visit", id);
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  function exportCsv() {
    const rows = card.visits;
    const header = ["Date of visit", "Status", "Doctor", "Reason of visit", "Diagnosis", "Medication", "Remarks"];
    const escape = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [header.join(",")].concat(rows.map((v) => [fmtDateTime(v.checked_in_at ?? v.created_at), labelStatus(v.status), v.doctor_name ?? "", v.reason ?? "", v.diagnosis ?? "", v.medication_summary ?? "", v.remarks ?? ""].map(escape).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `medical-records-${card.patient?.patient_code ?? "patient"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // In print mode render only the print sheet.
  if (printMode) {
    return (
      <div className="mx-auto max-w-4xl bg-surface p-6 text-text-primary print:p-0">
        <PrintSheet clinic={clinic} patient={card.patient} visit={printVisit} vitals={card.vitals} />
        <div className="no-print mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => window.close()}>Close</Button>
          <Button onClick={() => window.print()}><Printer data-icon="inline-start" aria-hidden="true" />Print / Save PDF</Button>
        </div>
        <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">Clinical workspace</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-secondary">Medical Records</h1>
          <p className="mt-1 text-sm text-text-secondary">Review patient history, vitals, medications, labs, and visit outcomes in one place.</p>
        </div>
      </div>

      <MedicalRecordsToolbar
        {...filters}
        patients={patients}
        selectedVisitId={selectedVisit?.id ?? null}
      />

      {!card.patient ? (
        <Card className="border-hairline shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 flex size-14 items-center justify-center rounded-pill bg-primary-tint text-primary">
              <FileClock className="size-7" aria-hidden="true" />
            </div>
            <p className="text-base font-semibold text-text-primary">Select a patient to view medical records</p>
            <p className="mt-1 max-w-md text-sm text-text-secondary">Search by patient name, ID, phone, or diagnosis, then use filters to narrow visits and lab results.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-4">
          <div className="xl:row-span-3">
            <PatientDataCard patient={card.patient} />
          </div>

          <LastVitalsCard vitals={card.vitals} onViewAll={() => setVitalsOpen(true)} />
          <MajorProblemsCard items={card.majorProblems} />
          <MedicalHistoryCard items={card.medicalHistory} />

          <ChronicMedicationCard items={card.chronicMedications} onSelect={setMedOpen} onPrint={() => { if (printVisit) { selectVisit(printVisit.id); window.open(`${pathname}?${new URLSearchParams({ ...Object.fromEntries(searchParams.entries()), print: "1", visit: printVisit.id, patient: card.patient?.patient_code ?? card.patient?.id ?? "" }).toString()}`, "_blank", "noopener,noreferrer"); } }} />
          <LabResultsCard items={card.labResults} abnormalCount={card.abnormalOnlyCount} />
          <LastVisitCard visit={selectedVisit} onPrint={() => { if (selectedVisit) window.open(`${pathname}?${new URLSearchParams({ ...Object.fromEntries(searchParams.entries()), print: "1", visit: selectedVisit.id, patient: card.patient?.patient_code ?? card.patient?.id ?? "" }).toString()}`, "_blank", "noopener,noreferrer"); }} />

          <div className="xl:col-span-3">
            <AllVisitsCard visits={card.visits} selectedId={selectedVisit?.id ?? null} onSelect={(v) => { selectVisit(v.id); setVisitOpen(v); }} onExport={exportCsv} />
          </div>
        </div>
      )}

      <Dialog open={!!medOpen} onOpenChange={(o) => !o && setMedOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Medication details</DialogTitle>
            <DialogDescription>Review the selected chronic medication and print the current prescription when needed.</DialogDescription>
          </DialogHeader>
          {medOpen && (
            <div className="space-y-3 text-sm">
              <DetailRow label="Medicine" value={medOpen.medicine_name} />
              <DetailRow label="Strength" value={medOpen.strength} />
              <DetailRow label="Frequency" value={medOpen.frequency} />
              <DetailRow label="Duration" value={medOpen.duration} />
              <DetailRow label="Instructions" value={medOpen.instructions} />
              <DetailRow label="Status" value={medOpen.status === "active" ? "Active" : "Pending review"} />
              <DetailRow label="Date added" value={fmtDate(medOpen.created_at)} />
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setMedOpen(null)}>Close</Button>
                <Button onClick={() => { if (printVisit) window.open(`${pathname}?${new URLSearchParams({ ...Object.fromEntries(searchParams.entries()), print: "1", visit: printVisit.id, patient: card.patient?.patient_code ?? card.patient?.id ?? "" }).toString()}`, "_blank", "noopener,noreferrer"); }}>
                  <Printer data-icon="inline-start" aria-hidden="true" />Print prescription
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!visitOpen} onOpenChange={(o) => !o && setVisitOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Visit details</DialogTitle>
            <DialogDescription>Summary of the selected visit.</DialogDescription>
          </DialogHeader>
          {visitOpen && (
            <div className="space-y-3 text-sm">
              <DetailRow label="Date" value={fmtDateTime(visitOpen.checked_in_at ?? visitOpen.created_at)} />
              <DetailRow label="Status" value={labelStatus(visitOpen.status)} />
              <DetailRow label="Doctor" value={visitOpen.doctor_name} />
              <DetailRow label="Reason of visit" value={visitOpen.reason} />
              <DetailRow label="Diagnosis" value={visitOpen.diagnosis} />
              <DetailRow label="Medication" value={visitOpen.medication_summary} />
              <DetailRow label="Remarks" value={visitOpen.remarks} />
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setVisitOpen(null)}>Close</Button>
                <Button onClick={() => window.open(`${pathname}?${new URLSearchParams({ ...Object.fromEntries(searchParams.entries()), print: "1", visit: visitOpen.id, patient: card.patient?.patient_code ?? card.patient?.id ?? "" }).toString()}`, "_blank", "noopener,noreferrer")}>
                  <Printer data-icon="inline-start" aria-hidden="true" />Print / PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={vitalsOpen} onOpenChange={setVitalsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Vitals history</DialogTitle>
            <DialogDescription>Latest recorded vitals for this patient.</DialogDescription>
          </DialogHeader>
          {card.vitals ? (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <DetailRow label="Weight" value={card.vitals.weight != null ? `${card.vitals.weight} kg` : null} />
              <DetailRow label="Height" value={card.vitals.height != null ? `${card.vitals.height} cm` : null} />
              <DetailRow label="Blood pressure" value={card.vitals.systolic_bp != null && card.vitals.diastolic_bp != null ? `${card.vitals.systolic_bp}/${card.vitals.diastolic_bp} mmHg` : card.vitals.blood_pressure} />
              <DetailRow label="Pulse" value={card.vitals.pulse != null ? `${card.vitals.pulse} bpm` : null} />
              <DetailRow label="Temperature" value={card.vitals.temperature != null ? `${card.vitals.temperature} °F` : null} />
              <DetailRow label="SpO2" value={card.vitals.spo2 != null ? `${card.vitals.spo2}%` : null} />
              <DetailRow label="Recorded" value={fmtDateTime(card.vitals.recorded_at)} />
            </div>
          ) : <p className="text-sm text-text-secondary">No vitals recorded.</p>}
        </DialogContent>
      </Dialog>

      {/* Hidden printable area for current-page print fallback */}
      <div className="hidden print:block">
        <PrintSheet clinic={clinic} patient={card.patient} visit={printVisit} vitals={card.vitals} />
      </div>
      <style>{`@media print {
        body * { visibility: hidden; }
        .print-sheet, .print-sheet * { visibility: visible; }
        .print-sheet { position: absolute; left: 0; top: 0; width: 100%; padding: 24px; background: white; }
        .no-print { display: none !important; }
      }`}</style>
    </div>
  );
}
function CardShell({ title, icon: Icon, action, children, className }: { title: string; icon: React.ComponentType<{className?: string; "aria-hidden"?: boolean}>; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("h-full border-hairline shadow-none", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-control bg-primary-tint text-primary">
            <Icon className="size-4" aria-hidden />
          </span>
          <CardTitle className="text-[15px] font-semibold text-secondary">{title}</CardTitle>
        </div>
        {action}
      </CardHeader>
      <CardContent className="p-4 pt-0">{children}</CardContent>
    </Card>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  const empty = value === null || value === undefined || value === "" || value === "—";
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">{label}</dt>
      <dd className={cn("mt-1 text-sm", empty ? "text-text-muted" : "text-text-primary")}>{empty ? "—" : value}</dd>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  const empty = value === null || value === undefined || value === "" || value === "—";
  if (empty) return (
    <div className="flex justify-between gap-4 border-b border-hairline-soft py-1.5 last:border-0">
      <span className="text-text-muted">{label}</span>
      <span className="text-text-muted">—</span>
    </div>
  );
  return (
    <div className="flex justify-between gap-4 border-b border-hairline-soft py-1.5 last:border-0">
      <span className="text-text-muted">{label}</span>
      <span className="text-right font-medium text-text-primary">{value}</span>
    </div>
  );
}

function PatientDataCard({ patient }: { patient: PatientDirectoryRow }) {
  const p = patient as PatientDirectoryRow & {
    pay_type?: string | null;
    id_card_no?: string | null;
    insurance_provider?: string | null;
    insured_id?: string | null;
  };
  const address = [patient.address?.line1, patient.address?.line2, patient.address?.city || patient.city, patient.address?.state, patient.address?.postalCode].filter(Boolean).join(", ") || patient.city;
  return (
    <CardShell title="Patient Data" icon={UserRound} className="xl:min-h-full">
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Personal information</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label="Name" value={patient.name} />
            <Field label="Patient ID" value={<span className="font-mono text-[13px]">{patient.patient_code ?? "-"}</span>} />
            <Field label="Pay type" value={p.pay_type ? p.pay_type.replace(/_/g, " ") : null} />
            <Field label="Blood group" value={patient.blood_group} />
            <Field label="ID card no" value={p.id_card_no ?? null} />
            <Field label="Phone" value={patient.phone} />
            <div className="col-span-2"><Field label="Address" value={address} /></div>
            <div className="col-span-2"><Field label="Email" value={<span className="break-all">{patient.email}</span>} /></div>
          </dl>
        </div>
        <div className="border-t border-hairline-soft pt-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Insurance information</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label="Insurance" value={p.insurance_provider ?? null} />
            <Field label="Insured ID" value={p.insured_id ?? null} />
          </dl>
        </div>
      </div>
    </CardShell>
  );
}

function ViewAll({ onClick, label = "View All" }: { onClick?: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-control">
      {label}<ChevronRight className="size-3.5" aria-hidden />
    </button>
  );
}

function LastVitalsCard({ vitals, onViewAll }: { vitals: MedicalRecordCard["vitals"]; onViewAll: () => void }) {
  const bp = vitals?.systolic_bp != null && vitals?.diastolic_bp != null ? `${vitals.systolic_bp}/${vitals.diastolic_bp} mmHg` : vitals?.blood_pressure || "—";
  return (
    <CardShell title="Last Vitals" icon={Activity} action={<ViewAll onClick={onViewAll} />}>
      <div className="space-y-2.5">
        <VitalRow label="Weight" value={vitals?.weight != null ? `${vitals.weight} kg` : "—"} />
        <VitalRow label="Height" value={vitals?.height != null ? `${vitals.height} cm` : "—"} />
        <VitalRow label="Blood pressure" value={bp} />
        <VitalRow label="Pulse" value={vitals?.pulse != null ? `${vitals.pulse} bpm` : "—"} />
      </div>
      {vitals?.recorded_at ? <p className="mt-3 text-[11px] text-text-muted">Recorded {fmtDateTime(vitals.recorded_at)}</p> : null}
    </CardShell>
  );
}

function VitalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-hairline-soft py-1.5 last:border-0 last:pb-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={cn("text-sm font-medium", value === "—" ? "text-text-muted" : "text-text-primary")}>{value}</span>
    </div>
  );
}

function MajorProblemsCard({ items }: { items: MedicalRecordCard["majorProblems"] }) {
  return (
    <CardShell title="Major Problems" icon={AlertTriangle} action={<span className="text-[11px] text-text-muted">{items.length} items</span>}>
      {items.length === 0 ? <EmptyLine text="No major problems recorded." /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-hairline-soft text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-text-muted"><th className="pb-2 pr-3">Type</th><th className="pb-2">Date</th></tr></thead>
            <tbody>{items.slice(0, 4).map((i) => (<tr key={i.id} className="border-b border-hairline-soft last:border-0"><td className="py-2 pr-3 text-text-primary">{i.condition}</td><td className="py-2 text-text-secondary whitespace-nowrap">{fmtDate(i.date ?? i.created_at)}</td></tr>))}</tbody>
          </table>
        </div>
      )}
    </CardShell>
  );
}

function MedicalHistoryCard({ items }: { items: MedicalRecordCard["medicalHistory"] }) {
  return (
    <CardShell title="Medical History" icon={History} action={<span className="text-[11px] text-text-muted">{items.length} items</span>}>
      {items.length === 0 ? <EmptyLine text="No medical history recorded." /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-hairline-soft text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-text-muted"><th className="pb-2 pr-3">Type</th><th className="pb-2">Date</th></tr></thead>
            <tbody>{items.slice(0, 4).map((i) => (<tr key={i.id} className="border-b border-hairline-soft last:border-0"><td className="py-2 pr-3 text-text-primary">{i.condition}<span className="ml-2 text-[11px] text-text-muted capitalize">{i.category.replace(/_/g, " ")}</span></td><td className="py-2 text-text-secondary whitespace-nowrap">{fmtDate(i.date ?? i.created_at)}</td></tr>))}</tbody>
          </table>
        </div>
      )}
    </CardShell>
  );
}

function ChronicMedicationCard({ items, onSelect, onPrint }: { items: PatientMedication[]; onSelect: (m: PatientMedication) => void; onPrint: () => void }) {
  return (
    <CardShell title="Chronic Medication" icon={Pill} action={<button type="button" onClick={onPrint} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-control"><Printer className="size-3.5" aria-hidden />Print</button>}>
      {items.length === 0 ? <EmptyLine text="No active chronic medications." /> : (
        <ul className="space-y-1">
          {items.slice(0, 5).map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => onSelect(m)} className="flex w-full items-center justify-between gap-3 rounded-control border border-transparent px-2 py-2 text-left hover:border-hairline hover:bg-app focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary">{m.medicine_name}{m.strength ? <span className="text-text-secondary"> {m.strength}</span> : null}</p>
                  <p className="mt-0.5 text-[11px] text-text-muted">{fmtDate(m.created_at)}</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </CardShell>
  );
}

function LabResultsCard({ items, abnormalCount }: { items: PatientLabResult[]; abnormalCount: number }) {
  return (
    <CardShell title="Lab Results" icon={FlaskConical} action={abnormalCount > 0 ? <Badge variant="warning">{abnormalCount} abnormal</Badge> : <Badge variant="success">Stable</Badge>}>
      {items.length === 0 ? <EmptyLine text="No lab results found for this filter." /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-hairline-soft text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-text-muted"><th className="pb-2 pr-2">Test</th><th className="pb-2 pr-2">Result</th><th className="pb-2">Range</th></tr></thead>
            <tbody>
              {items.slice(0, 5).map((r) => {
                const tone = labTone(r);
                return (
                  <tr key={r.id} className="border-b border-hairline-soft last:border-0 align-top">
                    <td className="py-2 pr-2 text-text-primary">{r.test_name}</td>
                    <td className="py-2 pr-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={cn("font-medium", tone.value)}>{r.test_value ?? "—"}{r.unit ? <span className="ml-1 text-[11px] font-normal text-text-muted">{r.unit}</span> : null}</span>
                        <span className={cn("inline-flex items-center rounded-pill border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide", tone.cls)}>{tone.label}</span>
                      </div>
                    </td>
                    <td className="py-2 text-text-secondary whitespace-nowrap">{r.reference_range ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </CardShell>
  );
}

function LastVisitCard({ visit, onPrint }: { visit: MedicalRecordVisitRow | null; onPrint: () => void }) {
  return (
    <CardShell title="Last Visit" icon={Stethoscope} action={<button type="button" onClick={onPrint} disabled={!visit} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-control"><Printer className="size-3.5" aria-hidden />Print / PDF</button>}>
      {!visit ? <EmptyLine text="No visit selected." /> : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted">
            <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{fmtDateTime(visit.checked_in_at ?? visit.created_at)}</span>
            {statusBadge(visit.status)}
          </div>
          <SectionLine label="Reason of visit" value={visit.reason} />
          <SectionLine label="Diagnosis" value={visit.diagnosis} />
          <SectionLine label="Medication" value={visit.medication_summary} />
        </div>
      )}
    </CardShell>
  );
}

function SectionLine({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="border-b border-hairline-soft pb-3 last:border-0 last:pb-0">
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">{label}</p>
      <p className={cn("mt-1 text-sm", value ? "text-text-primary" : "text-text-muted")}>{value || "—"}</p>
    </div>
  );
}

function AllVisitsCard({ visits, selectedId, onSelect, onExport }: { visits: MedicalRecordVisitRow[]; selectedId: string | null; onSelect: (v: MedicalRecordVisitRow) => void; onExport: () => void }) {
  return (
    <CardShell title="All Visits" icon={HeartPulse} action={<Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-primary" onClick={onExport}>Export</Button>}>
      {visits.length === 0 ? <EmptyLine text="No visits match the current filters." /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-hairline-soft text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-text-muted">
                <th className="pb-2 pr-3">Date of last visit</th>
                <th className="pb-2 pr-3">Details of visit</th>
                <th className="pb-2 pr-3">Remarks</th>
                <th className="pb-2 pr-3">Result of pregnancy</th>
                <th className="pb-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {visits.map((v) => (
                <tr key={v.id} className={cn("border-b border-hairline-soft last:border-0 cursor-pointer hover:bg-app/70", selectedId === v.id && "bg-primary-tint/40")} onClick={() => onSelect(v)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(v); } }} tabIndex={0}>
                  <td className="py-3 pr-3 align-top whitespace-nowrap text-text-primary">{fmtDateTime(v.checked_in_at ?? v.created_at)}</td>
                  <td className="py-3 pr-3 align-top">
                    <p className="font-medium text-text-primary">{v.reason || v.diagnosis || "Visit record"}</p>
                    <p className="mt-0.5 text-xs text-text-secondary">{v.diagnosis ? `Diagnosis: ${v.diagnosis}` : "No diagnosis recorded"}</p>
                    {v.medication_summary ? <p className="mt-0.5 text-xs text-text-muted">Rx: {v.medication_summary}</p> : null}
                  </td>
                  <td className="py-3 pr-3 align-top text-text-secondary">{v.remarks || "—"}</td>
                  <td className="py-3 pr-3 align-top text-text-secondary">{v.result_of_pregnancy || "—"}</td>
                  <td className="py-3 align-top">{statusBadge(v.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[11px] text-text-muted">Click a row to preview visit details. Use filters above to narrow by date, status, or abnormal labs.</p>
    </CardShell>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <p className="py-4 text-sm text-text-muted">{text}</p>;
}

function PrintSheet({ clinic, patient, visit, vitals }: { clinic: { name: string; phone: string | null; email: string | null; address: string | null; doctorName: string | null }; patient: PatientDirectoryRow | null; visit: MedicalRecordVisitRow | null; vitals: MedicalRecordCard["vitals"] }) {
  return (
    <div className="print-sheet bg-surface text-text-primary">
      <div className="border-b-2 border-secondary pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Medical record / prescription summary</p>
            <h2 className="mt-1 text-2xl font-bold text-secondary">{clinic.name}</h2>
            <p className="mt-1 text-sm text-text-secondary">{[clinic.address, clinic.phone, clinic.email].filter(Boolean).join(" · ") || "Clinic contact details not configured"}</p>
          </div>
          <div className="text-right text-sm text-text-secondary">
            <p><span className="font-medium text-text-primary">Date:</span> {fmtDateTime(visit?.checked_in_at ?? visit?.created_at ?? new Date().toISOString())}</p>
            <p><span className="font-medium text-text-primary">Doctor:</span> {visit?.doctor_name || clinic.doctorName || "—"}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 border-b border-hairline pb-4 text-sm">
        <div className="space-y-1">
          <p><span className="font-medium text-text-primary">Patient:</span> {patient?.name ?? "—"}</p>
          <p><span className="font-medium text-text-primary">Patient ID:</span> <span className="font-mono">{patient?.patient_code ?? "—"}</span></p>
          <p><span className="font-medium text-text-primary">Blood group:</span> {patient?.blood_group ?? "—"}</p>
          <p><span className="font-medium text-text-primary">Phone:</span> {patient?.phone ?? "—"}</p>
        </div>
        <div className="space-y-1">
          <p><span className="font-medium text-text-primary">Age/Gender:</span> {[patient?.age != null ? `${patient.age} yrs` : null, patient?.gender].filter(Boolean).join(" / ") || "-"}</p>
          <p><span className="font-medium text-text-primary">Insurance:</span> {(patient as (PatientDirectoryRow & { insurance_provider?: string | null; insured_id?: string | null }) | null)?.insurance_provider ?? "-"}{(patient as (PatientDirectoryRow & { insurance_provider?: string | null; insured_id?: string | null }) | null)?.insured_id ? ` (${(patient as (PatientDirectoryRow & { insurance_provider?: string | null; insured_id?: string | null }) | null)?.insured_id})` : ""}</p>
          <p><span className="font-medium text-text-primary">Address:</span> {[patient?.address?.line1, patient?.address?.city || patient?.city].filter(Boolean).join(", ") || "-"}</p>
          <p><span className="font-medium text-text-primary">Visit status:</span> {visit ? labelStatus(visit.status) : "-"}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-3 border-b border-hairline pb-4 text-sm">
        <PrintVital label="BP" value={vitals?.systolic_bp != null && vitals?.diastolic_bp != null ? `${vitals.systolic_bp}/${vitals.diastolic_bp}` : vitals?.blood_pressure} />
        <PrintVital label="Pulse" value={vitals?.pulse != null ? `${vitals.pulse} bpm` : null} />
        <PrintVital label="Weight" value={vitals?.weight != null ? `${vitals.weight} kg` : null} />
        <PrintVital label="Temp" value={vitals?.temperature != null ? `${vitals.temperature} °F` : null} />
      </div>

      <div className="mt-4 space-y-4 text-sm">
        <PrintBlock label="Reason of visit" value={visit?.reason} />
        <PrintBlock label="Diagnosis" value={visit?.diagnosis} />
        <PrintBlock label="Medications / Prescription" value={visit?.medication_summary} />
        <PrintBlock label="Remarks / Instructions" value={visit?.remarks} />
      </div>

      <div className="mt-10 grid grid-cols-2 gap-8 pt-8 text-sm">
        <div>
          <div className="border-t border-text-muted/40 pt-2 text-text-secondary">Patient signature</div>
        </div>
        <div className="text-right">
          <div className="border-t border-text-muted/40 pt-2 text-text-secondary">Doctor signature / stamp</div>
          <p className="mt-2 font-medium text-text-primary">{visit?.doctor_name || clinic.doctorName || ""}</p>
        </div>
      </div>
      <p className="mt-6 text-[10px] text-text-muted">Generated from MedBook AI medical records. This summary is for clinical documentation and does not replace original signed prescriptions where required.</p>
    </div>
  );
}

function PrintVital({ label, value }: { label: string; value: string | null | undefined }) {
  return <div><p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-text-muted">{label}</p><p className="mt-1 font-medium text-text-primary">{value || "—"}</p></div>;
}
function PrintBlock({ label, value }: { label: string; value: string | null | undefined }) {
  return <div><p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">{label}</p><p className="mt-1 whitespace-pre-wrap text-text-primary">{value || "—"}</p></div>;
}
