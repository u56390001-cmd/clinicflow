"use client";

import { useMemo } from "react";
import { Building2, CheckCircle2, Clock3, FileText, Search, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils/currency";
import type { OverviewRow, WorkspaceMode, WorkspaceStats } from "./types";
import { formatDate, seatLabel, Stat, StatusBadge } from "./ui-helpers";

export function OverviewPlans({
  mode,
  stats,
  rows,
  query,
  onQueryChange,
  onManage,
}: {
  mode: WorkspaceMode;
  stats: WorkspaceStats;
  rows: OverviewRow[];
  query: string;
  onQueryChange: (value: string) => void;
  onManage: (row: OverviewRow) => void;
}) {
  const planMix = useMemo(() => {
    const mix = new Map<string, { name: string; count: number; price: number; currency: string }>();
    for (const row of rows) {
      const key = row.planId ?? row.planCode ?? row.planName;
      const current = mix.get(key) ?? {
        name: row.planName,
        count: 0,
        price: row.planPrice,
        currency: row.planCurrency,
      };
      current.count += 1;
      mix.set(key, current);
    }
    return [...mix.entries()].slice(0, 6);
  }, [rows]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          icon={Building2}
          label={mode === "admin" ? "Clinics" : "Plan"}
          value={mode === "admin" ? String(stats.clinics) : (rows[0]?.planName ?? "—")}
        />
        <Stat icon={CheckCircle2} label="Active" value={String(stats.active)} />
        <Stat icon={Clock3} label="Expiring soon" value={String(stats.expiring)} />
        <Stat icon={FileText} label="Pending approvals" value={String(stats.pending)} />
        <Stat
          icon={Wallet}
          label={mode === "admin" ? "Monthly recurring" : "Plan price"}
          value={stats.mrr}
        />
      </div>

      {mode === "admin" && planMix.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {planMix.map(([key, plan]) => (
            <div
              key={key}
              className="rounded-card border border-text-muted/20 bg-surface p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                {plan.name}
              </p>
              <p className="mt-1 text-2xl font-semibold text-secondary">{plan.count}</p>
              <p className="text-xs text-text-muted">
                clinic{plan.count === 1 ? "" : "s"} · {formatCurrency(plan.price, plan.currency)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
          <div>
            <CardTitle className="text-base">Overview &amp; Plans</CardTitle>
            <p className="mt-1 text-sm text-text-secondary">
              {mode === "admin"
                ? "Every clinic's plan, status, period and seat usage."
                : "Your clinic's current plan, period and seat usage."}
            </p>
          </div>
          {mode === "admin" ? (
            <div className="relative w-full max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              />
              <Input
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="Search clinic, slug or plan"
                className="pl-9"
                aria-label="Search subscriptions"
              />
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-app text-xs uppercase tracking-wide text-text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Clinic</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Period</th>
                <th className="px-4 py-3 font-medium">Doctors</th>
                <th className="px-4 py-3 font-medium">Team logins</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-text-muted/15">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-text-muted">
                    No subscription records found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.clinicId}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-secondary">{row.clinicName}</p>
                      <p className="text-xs text-text-muted">{row.clinicSlug}</p>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {row.planName}
                      <div className="text-xs text-text-muted">{row.priceLabel}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      <div>{formatDate(row.periodStart)}</div>
                      <div>{formatDate(row.periodEnd)}</div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {row.doctorsUsed} / {seatLabel(row.doctorLimit)}
                      {row.doctorOverride !== null ? (
                        <div className="text-xs text-text-muted">manual override</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {row.teamUsed} / {seatLabel(row.teamLimit)}
                      {row.teamOverride !== null ? (
                        <div className="text-xs text-text-muted">manual override</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onManage(row)}
                      >
                        {mode === "admin" ? "Manage" : "View"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
