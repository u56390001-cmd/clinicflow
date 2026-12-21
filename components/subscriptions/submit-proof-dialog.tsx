"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { submitPaymentAction } from "@/lib/actions/billing";
import { formatCurrency } from "@/lib/utils/currency";
import type { PaymentMethod, SubscriptionPlan } from "@/types/database";
import type { Notice } from "./types";

export function SubmitProofDialog({
  open,
  onOpenChange,
  methods,
  plans,
  onNotice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  methods: PaymentMethod[];
  plans: SubscriptionPlan[];
  onNotice: (notice: Notice) => void;
}) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await submitPaymentAction(null, formData);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onNotice({ ok: true, message: "Payment proof submitted. Admin will review it." });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Submit payment proof</DialogTitle>
          <DialogDescription>
            Transfer manually to one of the accounts, then share the receipt for verification.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-3">
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof-plan">Plan</Label>
            <NativeSelect id="proof-plan" name="planId" defaultValue="" required>
              <option value="" disabled>
                Select a plan
              </option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} — {formatCurrency(plan.price, plan.currency)} / {plan.billing_interval}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof-method">Payment account</Label>
            <NativeSelect id="proof-method" name="paymentMethodId" defaultValue="" required>
              <option value="" disabled>
                Select an account
              </option>
              {methods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="proof-amount">Amount transferred</Label>
              <Input id="proof-amount" name="amount" type="number" min={1} step="0.01" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="proof-reference">Transaction / reference ID</Label>
              <Input id="proof-reference" name="transactionReference" required />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="proof-sender">Sender name</Label>
              <Input id="proof-sender" name="senderName" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="proof-sender-phone">Sender phone</Label>
              <Input id="proof-sender-phone" name="senderPhone" required />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof-file">Receipt image or PDF</Label>
            <Input
              id="proof-file"
              name="proof"
              type="file"
              accept="image/*,application/pdf"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proof-notes">Notes (optional)</Label>
            <Input id="proof-notes" name="notes" placeholder="Anything the admin should know" />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || methods.length === 0}>
              {busy ? "Submitting..." : "Submit proof"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
