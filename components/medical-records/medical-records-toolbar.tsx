"use client";

import { useMemo, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Printer, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Option = { value: string; label: string };
type PatientOption = { id: string; label: string };

export function MedicalRecordsToolbar({
  q,
  patient,
  status,
  visitType,
  abnormal,
  from,
  to,
  patients,
  selectedVisitId,
}: {
  q: string;
  patient: string;
  status: string;
  visitType: string;
  abnormal: string;
  from: string;
  to: string;
  patients: PatientOption[];
  selectedVisitId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const values = useMemo(
    () => ({ q, patient, status, visitType, abnormal, from, to }),
    [q, patient, status, visitType, abnormal, from, to],
  );

  function push(next: Partial<typeof values>) {
    const sp = new URLSearchParams(searchParams.toString());
    const merged = { ...values, ...next };
    (Object.keys(merged) as (keyof typeof merged)[]).forEach((k) => {
      const v = merged[k];
      if (!v || v === "all") sp.delete(k); else sp.set(k, v);
    });
    // reset visit selection when patient/search changes
    if (next.q !== undefined || next.patient !== undefined) sp.delete("visit");
    startTransition(() => router.replace(`${pathname}?${sp.toString()}`));
  }

  function onExport() {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("export", "csv");
    window.location.href = `${pathname}?${sp.toString()}`;
  }

  function onPrint() {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("print", "1");
    if (selectedVisitId) sp.set("visit", selectedVisitId);
    window.open(`${pathname}?${sp.toString()}`, "_blank", "noopener,noreferrer");
  }

  return (
    <Card className="no-print border-hairline shadow-none">
      <CardContent className="p-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
                Search patient / record
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                <Input
                  defaultValue={q}
                  placeholder="Search by name, patient ID, phone, diagnosis..."
                  className="pl-9"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") push({ q: (e.target as HTMLInputElement).value });
                  }}
                  onBlur={(e) => { if (e.target.value !== q) push({ q: e.target.value }); }}
                  aria-label="Search medical records"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={onExport} disabled={isPending}>
                <Download data-icon="inline-start" aria-hidden="true" />
                Export
              </Button>
              <Button type="button" onClick={onPrint} disabled={isPending}>
                <Printer data-icon="inline-start" aria-hidden="true" />
                Print / Export PDF
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <SelectField label="Patient" value={patient} onChange={(v) => push({ patient: v })} options={[{ value: "", label: "Select patient" }, ...patients.map((p) => ({ value: p.id, label: p.label }))]} />
            <SelectField label="Visit status" value={status} onChange={(v) => push({ status: v })} options={STATUS_OPTIONS} />
            <SelectField label="Visit type" value={visitType} onChange={(v) => push({ visitType: v })} options={VISIT_TYPE_OPTIONS} />
            <SelectField label="Lab results" value={abnormal} onChange={(v) => push({ abnormal: v })} options={ABNORMAL_OPTIONS} />
            <div className="grid grid-cols-2 gap-2">
              <DateField label="From" value={from} onChange={(v) => push({ from: v })} />
              <DateField label="To" value={to} onChange={(v) => push({ to: v })} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const STATUS_OPTIONS: Option[] = [
  { value: "all", label: "All statuses" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled / Aborted" },
  { value: "no_show", label: "No show" },
];

const VISIT_TYPE_OPTIONS: Option[] = [
  { value: "all", label: "All visit types" },
  { value: "completed", label: "Completed visit" },
  { value: "in_consultation", label: "In consultation" },
  { value: "waiting", label: "Waiting" },
  { value: "checked_in", label: "Checked in" },
  { value: "scheduled", label: "Scheduled" },
];

const ABNORMAL_OPTIONS: Option[] = [
  { value: "all", label: "All labs" },
  { value: "abnormal", label: "Abnormal only" },
  { value: "normal", label: "Normal only" },
];

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Option[] }) {
  const id = `mr-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-10 w-full rounded-control border border-text-muted/40 bg-surface px-3 py-2 text-sm text-text-primary transition-colors hover:border-text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = `mr-${label.toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">{label}</label>
      <Input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
