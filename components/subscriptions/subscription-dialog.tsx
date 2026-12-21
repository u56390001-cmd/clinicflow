"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { updateSubscriptionAction } from "@/lib/actions/subscriptions";
import { formatCurrency } from "@/lib/utils/currency";
import type { SubscriptionStatus, SubscriptionPlan } from "@/types/database";
import type { Notice, OverviewRow, WorkspaceMode } from "./types";
import { formatDate, Info, seatLabel, SideDrawer, StatusBadge, toDateInput } from "./ui-helpers";

const STATUSES: SubscriptionStatus[] = [
  "pending_payment",
  "payment_submitted",
  "under_review",
  "approved",
  "active",
  "expiring",
  "expired",
  "rejected",
];

export function SubscriptionDialog({
  row,
  mode,
  plans,
  onClose,
  onNotice,
}: {
  row: OverviewRow;
  mode: WorkspaceMode;
  plans: SubscriptionPlan[];
  onClose: () => void;
  onNotice: (notice: Notice) => void;
}) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<SubscriptionStatus>(
    (STATUSES.includes(row.status as SubscriptionStatus)
      ? row.status
      : "pending_payment") as SubscriptionStatus,
  );
  const [planId, setPlanId] = useState(row.planId ?? "");
  const [start, setStart] = useState(toDateInput(row.periodStart));
  const [end, setEnd] = useState(toDateInput(row.periodEnd));
  const [doctorSeats, setDoctorSeats] = useState(
    row.doctorOverride === null ? "" : String(row.doctorOverride),
  );
  const [teamSeats, setTeamSeats] = useState(
    row.teamOverride === null ? "" : String(row.teamOverride),
  );
  const [note, setNote] = useState("");

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!row.subscriptionId) {
      setError("This clinic does not have a subscription record yet.");
      return;
    }
    const formData = new FormData();
    formData.set("subscriptionId", row.subscriptionId);
    formData.set("planId", planId);
    formData.set("status", status);
    formData.set("currentPeriodStart", start);
    formData.set("currentPeriodEnd", end);
    formData.set("doctorSeats", doctorSeats);
    formData.set("teamSeats", teamSeats);
    formData.set("note", note);

    startTransition(async () => {
      const result = await updateSubscriptionAction(null, formData);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onNotice({ ok: true, message: "Subscription updated." });
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <SideDrawer>
        <div className="flex items-start justify-between gap-4 border-b border-text-muted/20 px-5 py-4">
          <div>
            <DialogTitle>Subscription details</DialogTitle>
            <DialogDescription>
              {row.clinicName} · {row.clinicSlug}
            </DialogDescription>
          </div>
          <StatusBadge status={row.status} />
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Info label="Clinic ID" value={row.clinicId} />
            <Info label="Plan" value={`${row.planName} · ${row.priceLabel}`} />
            <Info label="Period start" value={formatDate(row.periodStart)} />
            <Info label="Period end" value={formatDate(row.periodEnd)} />
            <Info
              label="Doctors"
              value={`${row.doctorsUsed} / ${seatLabel(row.doctorLimit)}`}
            />
            <Info
              label="Team logins"
              value={`${row.teamUsed} / ${seatLabel(row.teamLimit)}`}
            />
          </div>

          {mode === "clinic" ? (
            <div className="mt-6 rounded-card border border-text-muted/20 bg-app p-4 text-sm text-text-secondary">
              Contact your platform administrator to change the plan, period or
              manual seat limits.
            </div>
          ) : (
            <form onSubmit={save} className="mt-6 flex flex-col gap-4">
              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="subscription-plan">Plan</Label>
                <NativeSelect
                  id="subscription-plan"
                  value={planId}
                  onChange={(event) => setPlanId(event.target.value)}
                  required
                >
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} — {formatCurrency(plan.price, plan.currency)} /{" "}
                      {plan.billing_interval}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="subscription-status">Status</Label>
                <NativeSelect
                  id="subscription-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as SubscriptionStatus)}
                  required
                >
                  {STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {value.replaceAll("_", " ")}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="period-start">Period start</Label>
                  <Input
                    id="period-start"
                    type="date"
                    value={start}
                    onChange={(event) => setStart(event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="period-end">Period end</Label>
                  <Input
                    id="period-end"
                    type="date"
                    value={end}
                    onChange={(event) => setEnd(event.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="doctor-seats">Doctor seat override</Label>
                  <Input
                    id="doctor-seats"
                    type="number"
                    min={0}
                    value={doctorSeats}
                    onChange={(event) => setDoctorSeats(event.target.value)}
                    placeholder="Plan default"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="team-seats">Team seat override</Label>
                  <Input
                    id="team-seats"
                    type="number"
                    min={0}
                    value={teamSeats}
                    onChange={(event) => setTeamSeats(event.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-text-muted">
                Leave a seat field empty to use the plan default. Plan limits are
                {` ${seatLabel(row.doctorLimit)}`} doctors and{" "}
                {` ${seatLabel(row.teamLimit)}`} team logins.
              </p>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="subscription-note">Audit note (optional)</Label>
                <Input
                  id="subscription-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Why this change was made"
                  maxLength={4000}
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-text-muted/20 pt-4">
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy || !planId}>
                  {busy ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </SideDrawer>
    </Dialog>
  );
}
