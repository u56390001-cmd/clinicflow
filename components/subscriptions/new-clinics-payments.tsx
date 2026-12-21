"use client";

import { CreditCard, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils/currency";
import type { RequestRow, WorkspaceMode } from "./types";
import { formatDateTime, SectionHeader, StatusBadge } from "./ui-helpers";

export function NewClinicsPayments({
  mode,
  rows,
  query,
  filter,
  onQueryChange,
  onFilterChange,
  onReview,
  onSubmitProof,
}: {
  mode: WorkspaceMode;
  rows: RequestRow[];
  query: string;
  filter: string;
  onQueryChange: (value: string) => void;
  onFilterChange: (value: string) => void;
  onReview: (row: RequestRow) => void;
  onSubmitProof: () => void;
}) {
  return (
    <Card>
      <SectionHeader
        title="New Clinics & Payments"
        description={
          mode === "admin"
            ? "Review clinic signup requests and manual payment proofs in one queue."
            : "Track your manual payment submissions and their review status."
        }
        action={
          mode === "clinic" ? (
            <Button onClick={onSubmitProof}>
              <CreditCard aria-hidden="true" className="mr-2 size-4" />
              Submit payment proof
            </Button>
          ) : null
        }
      />
      <div className="flex flex-col gap-2 md:flex-row">
        <div className="relative w-full md:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
          />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search clinic, contact or reference"
            className="pl-9"
            aria-label="Search requests"
          />
        </div>
        <NativeSelect
          value={filter}
          onChange={(event) => onFilterChange(event.target.value)}
          className="md:w-52"
          aria-label="Filter requests"
        >
          <option value="all">All recent</option>
          <option value="pending">Pending only</option>
          {mode === "admin" ? <option value="registration">Clinic signups</option> : null}
          <option value="payment">Payment proofs</option>
        </NativeSelect>
      </div>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="bg-app text-xs uppercase tracking-wide text-text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Clinic</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Plan / Amount</th>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium">Submitted</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-text-muted/15">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-text-muted">
                  No pending clinic requests or payment proofs right now.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={`${row.kind}-${row.id}`}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-secondary">{row.clinicName}</p>
                    <p className="text-xs text-text-muted">
                      {row.clinicId
                        ? `Clinic ID: ${row.clinicId.slice(0, 8)}…`
                        : "New clinic signup"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {row.kind === "registration" ? "Clinic signup" : "Payment proof"}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    <div>{row.planName}</div>
                    <div className="text-xs text-text-muted">
                      {formatCurrency(row.amount, row.currency)}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                    {row.reference || "—"}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="outline" onClick={() => onReview(row)}>
                      {mode === "admin" ? "Review" : "View"}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
