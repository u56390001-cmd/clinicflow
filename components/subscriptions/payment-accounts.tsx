"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { deletePaymentMethodAction, savePaymentMethodAction } from "@/lib/actions/billing";
import { cn } from "@/lib/utils";
import type { PaymentMethod, PaymentMethodType } from "@/types/database";
import type { Notice, WorkspaceMode } from "./types";
import { SectionHeader } from "./ui-helpers";

type MethodForm = {
  id: string;
  type: PaymentMethodType;
  name: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
  instructions: string;
  sortOrder: string;
  active: boolean;
};

const EMPTY_FORM: MethodForm = {
  id: "",
  type: "bank_transfer",
  name: "",
  accountTitle: "",
  accountNumber: "",
  iban: "",
  instructions: "",
  sortOrder: "0",
  active: true,
};

export function PaymentAccounts({
  mode,
  methods,
  canSubmitProof,
  onSubmitProof,
  onNotice,
}: {
  mode: WorkspaceMode;
  methods: PaymentMethod[];
  canSubmitProof: boolean;
  onSubmitProof: () => void;
  onNotice: (notice: Notice) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<MethodForm | null>(null);
  const [busy, startTransition] = useTransition();

  function openNew() {
    setEditing({ ...EMPTY_FORM });
  }

  function openEdit(method: PaymentMethod) {
    setEditing({
      id: method.id,
      type: method.type,
      name: method.name,
      accountTitle: method.account_title ?? "",
      accountNumber: method.account_number ?? "",
      iban: method.iban ?? "",
      instructions: method.instructions ?? "",
      sortOrder: String(method.sort_order ?? 0),
      active: !!method.active,
    });
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const formData = new FormData();
    formData.set("id", editing.id);
    formData.set("type", editing.type);
    formData.set("name", editing.name);
    formData.set("accountTitle", editing.accountTitle);
    formData.set("accountNumber", editing.accountNumber);
    formData.set("iban", editing.iban);
    formData.set("instructions", editing.instructions);
    formData.set("sortOrder", editing.sortOrder);
    formData.set("active", editing.active ? "true" : "false");

    startTransition(async () => {
      const result = await savePaymentMethodAction(null, formData);
      if (!result.ok) {
        onNotice({ ok: false, message: result.message });
        return;
      }
      onNotice({ ok: true, message: "Payment account saved." });
      setEditing(null);
      router.refresh();
    });
  }

  function disable(method: PaymentMethod) {
    if (!confirm(`Disable ${method.name}? Clinics will no longer see it.`)) return;
    const formData = new FormData();
    formData.set("methodId", method.id);
    startTransition(async () => {
      const result = await deletePaymentMethodAction(null, formData);
      if (!result.ok) {
        onNotice({ ok: false, message: result.message });
        return;
      }
      onNotice({ ok: true, message: "Payment account disabled." });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        title="Payment Accounts"
        description={
          mode === "admin"
            ? "Configure the manual accounts clinics transfer to."
            : "Transfer to one of these accounts, then submit your receipt for verification."
        }
        action={
          <>
            {mode === "clinic" && canSubmitProof ? (
              <Button onClick={onSubmitProof}>
                <CreditCard aria-hidden="true" className="mr-2 size-4" />
                Submit payment proof
              </Button>
            ) : null}
            {mode === "admin" ? (
              <Button onClick={openNew}>
                <Plus aria-hidden="true" className="mr-2 size-4" />
                Add payment account
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {methods.length === 0 ? (
          <Card className="md:col-span-2 xl:col-span-3">
            <CardContent className="py-10 text-center text-sm text-text-muted">
              {mode === "admin"
                ? "No payment accounts configured yet."
                : "No active payment accounts are available right now."}
            </CardContent>
          </Card>
        ) : (
          methods.map((method) => (
            <Card key={method.id} className={cn(!method.active && "opacity-70")}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{method.name}</CardTitle>
                    <p className="mt-1 text-xs uppercase tracking-wide text-text-muted">
                      {method.type.replaceAll("_", " ")}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      "rounded-pill px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset",
                      method.active
                        ? "bg-brand-success-soft text-brand-success ring-brand-success/20"
                        : "bg-app text-text-secondary ring-text-muted/20",
                    )}
                  >
                    {method.active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <InfoLine label="Account title" value={method.account_title} />
                <InfoLine label="Account / number" value={method.account_number} copyable />
                <InfoLine label="IBAN" value={method.iban} copyable />
                {method.instructions ? (
                  <div className="rounded-control bg-app px-3 py-2 text-xs text-text-secondary">
                    {method.instructions}
                  </div>
                ) : null}
                {mode === "admin" ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={() => openEdit(method)}>
                      Edit
                    </Button>
                    {method.active ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-brand-danger hover:text-brand-danger"
                        onClick={() => disable(method)}
                      >
                        Disable
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit payment account" : "Add payment account"}</DialogTitle>
            <DialogDescription>
              Give clinics exact transfer details and a short note they can follow.
            </DialogDescription>
          </DialogHeader>
          {editing ? (
            <form onSubmit={save} className="flex flex-col gap-3">
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="payment-type">Method type</Label>
                  <NativeSelect
                    id="payment-type"
                    value={editing.type}
                    onChange={(event) =>
                      setEditing((form) =>
                        form
                          ? { ...form, type: event.target.value as PaymentMethodType }
                          : form,
                      )
                    }
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="jazzcash">JazzCash</option>
                    <option value="easypaisa">EasyPaisa</option>
                  </NativeSelect>
                </div>
                <Field label="Display name" value={editing.name} onChange={(value) => setEditing((f) => (f ? { ...f, name: value } : f))} required />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Account title" value={editing.accountTitle} onChange={(value) => setEditing((f) => (f ? { ...f, accountTitle: value } : f))} />
                  <Field label="Account / mobile number" value={editing.accountNumber} onChange={(value) => setEditing((f) => (f ? { ...f, accountNumber: value } : f))} />
                </div>
                <Field label="IBAN (optional)" value={editing.iban} onChange={(value) => setEditing((f) => (f ? { ...f, iban: value } : f))} />
                <Field label="Instructions" value={editing.instructions} onChange={(value) => setEditing((f) => (f ? { ...f, instructions: value } : f))} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Sort order" type="number" min={0} value={editing.sortOrder} onChange={(value) => setEditing((f) => (f ? { ...f, sortOrder: value } : f))} />
                  <label className="flex items-end gap-2 pb-2">
                    <input
                      type="checkbox"
                      checked={editing.active}
                      onChange={(event) => setEditing((f) => (f ? { ...f, active: event.target.checked } : f))}
                      className="size-4 rounded-control border-text-muted/40 text-primary"
                    />
                    <span className="text-sm text-text-primary">Active</span>
                  </label>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving..." : "Save account"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  min,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  min?: number;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Input
        type={type}
        min={min}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      />
    </div>
  );
}

function InfoLine({
  label,
  value,
  copyable,
}: {
  label: string;
  value: string | null;
  copyable?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-text-muted">{label}</p>
        <p className="break-all font-medium text-text-primary">{value}</p>
      </div>
      {copyable ? (
        <button
          type="button"
          className="shrink-0 text-xs font-medium text-primary hover:underline"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      ) : null}
    </div>
  );
}
