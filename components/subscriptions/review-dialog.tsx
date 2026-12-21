"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { approvePaymentAction, rejectPaymentAction } from "@/lib/actions/billing";
import { approveRegistrationAction, rejectRegistrationAction } from "@/lib/actions/registrations";
import { formatCurrency } from "@/lib/utils/currency";
import type { Notice, RequestRow, WorkspaceMode } from "./types";
import { formatDateTime, Info, SideDrawer, StatusBadge } from "./ui-helpers";

export function ReviewDialog({
  row,
  mode,
  onClose,
  onNotice,
}: {
  row: RequestRow;
  mode: WorkspaceMode;
  onClose: () => void;
  onNotice: (notice: Notice) => void;
}) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function approve() {
    if (!confirm(`Approve ${row.clinicName}? This will activate or extend their subscription.`)) return;
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      let result;
      if (row.kind === "registration") {
        formData.set("registrationId", row.id);
        result = await approveRegistrationAction(null, formData);
      } else {
        formData.set("submissionId", row.id);
        result = await approvePaymentAction(null, formData);
      }
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onNotice({
        ok: true,
        message:
          row.kind === "registration"
            ? "Clinic registration approved and account provisioned."
            : "Payment approved and subscription updated.",
      });
      onClose();
      router.refresh();
    });
  }

  function reject() {
    const clean = reason.trim();
    if (clean.length < 10) {
      setError("Enter a clear rejection reason (at least 10 characters).");
      return;
    }
    if (!confirm(`Reject ${row.clinicName}? The clinic will be notified.`)) return;
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("reason", clean);
      let result;
      if (row.kind === "registration") {
        formData.set("registrationId", row.id);
        result = await rejectRegistrationAction(null, formData);
      } else {
        formData.set("submissionId", row.id);
        result = await rejectPaymentAction(null, formData);
      }
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onNotice({ ok: true, message: "Request rejected." });
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <SideDrawer>
        <div className="flex items-start justify-between gap-4 border-b border-text-muted/20 px-5 py-4">
          <div>
            <DialogTitle>
              {row.kind === "registration" ? "Review clinic registration" : "Review payment proof"}
            </DialogTitle>
            <DialogDescription>
              {row.kind === "registration"
                ? "Verify the new clinic before provisioning access."
                : "Verify the transfer before activating the subscription."}
            </DialogDescription>
          </div>
          <StatusBadge status={row.status} />
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
          <div className="rounded-card border border-brand-line bg-brand-wash p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
              Clinic identification
            </p>
            <p className="mt-1 text-lg font-semibold text-secondary">{row.clinicName}</p>
            <p className="mt-1 font-mono text-xs text-text-secondary">
              {row.clinicId ? `Clinic ID: ${row.clinicId}` : "New clinic — ID assigned on approval"}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Info label="Type" value={row.kind === "registration" ? "Clinic signup" : "Payment proof"} />
            <Info label="Plan" value={row.planName} />
            <Info label="Amount" value={formatCurrency(row.amount, row.currency)} />
            <Info label="Reference / Txn ID" value={row.reference || row.detail.transactionReference} />
            <Info label="Submitted" value={formatDateTime(row.createdAt)} />
            <Info label="Status" value={<StatusBadge status={row.status} />} />
            <Info
              label="Contact"
              value={
                [row.detail.fullName, row.detail.email, row.detail.phone]
                  .filter(Boolean)
                  .join(" · ") || "—"
              }
            />
            <Info
              label="Clinic contact / city"
              value={[row.detail.clinicPhone, row.detail.city].filter(Boolean).join(" · ") || "—"}
            />
            {row.detail.methodName ? (
              <Info label="Payment account" value={row.detail.methodName} />
            ) : null}
            <Info label="Sender" value={row.kind === "registration" ? row.detail.fullName : "See reference details"} />
          </div>

          {row.detail.notes ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                Applicant notes
              </p>
              <p className="mt-1 rounded-control bg-app px-3 py-2 text-sm text-text-secondary">
                {row.detail.notes}
              </p>
            </div>
          ) : null}

          {row.detail.rejectionReason ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                Previous rejection reason
              </p>
              <p className="mt-1 rounded-control bg-brand-danger-soft px-3 py-2 text-sm text-brand-danger">
                {row.detail.rejectionReason}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {row.detail.proofFilePath ? (
              <Button asChild variant="outline" size="sm">
                <a href={row.detail.proofFilePath} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden="true" className="mr-2 size-4" />
                  Open proof
                </a>
              </Button>
            ) : (
              <p className="text-sm text-text-muted">No proof file attached.</p>
            )}
          </div>

          {error ? (
            <p className="rounded-control bg-brand-danger-soft px-3 py-2 text-sm text-brand-danger">
              {error}
            </p>
          ) : null}

          {mode === "admin" && row.status === "pending" ? (
            <div className="mt-auto flex flex-col gap-3 rounded-card border border-text-muted/20 bg-app p-4">
              <p className="text-sm font-medium text-secondary">Admin decision</p>
              <p className="text-xs text-text-muted">
                {row.kind === "registration"
                  ? "Approval creates the clinic and activates the selected plan."
                  : "Approval verifies the transfer and activates or extends the plan period."}
              </p>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="rejection-reason">Rejection reason (required only when rejecting)</Label>
                <Input
                  id="rejection-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Tell the clinic what to correct"
                  maxLength={4000}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={approve} disabled={busy}>
                  <ShieldCheck aria-hidden="true" className="mr-2 size-4" />
                  {row.kind === "registration" ? "Approve registration" : "Approve & activate"}
                </Button>
                <Button
                  variant="outline"
                  className="border-brand-danger/30 text-brand-danger hover:bg-brand-danger-soft"
                  onClick={reject}
                  disabled={busy}
                >
                  Reject request
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </SideDrawer>
    </Dialog>
  );
}
