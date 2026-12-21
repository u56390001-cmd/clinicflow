"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { APP_ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { NewClinicsPayments } from "./new-clinics-payments";
import { PaymentAccounts } from "./payment-accounts";
import { ReviewDialog } from "./review-dialog";
import { SubmitProofDialog } from "./submit-proof-dialog";
import { SubscriptionDialog } from "./subscription-dialog";
import { OverviewPlans } from "./overview-plans";
import type { Notice, OverviewRow, RequestRow, TabId, WorkspaceProps } from "./types";

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: "overview", label: "Overview & Plans" },
  { id: "requests", label: "New Clinics & Payments" },
  { id: "accounts", label: "Payment Accounts" },
];

function isTabId(value: string | null): value is TabId {
  return value === "overview" || value === "requests" || value === "accounts";
}

export function SubscriptionsWorkspace({
  mode,
  initialTab,
  upgradeKey,
  overview,
  requests,
  paymentMethods,
  plans,
  clinic,
}: WorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab");
  const activeTab: TabId = isTabId(urlTab)
    ? urlTab
    : isTabId(initialTab)
      ? initialTab
      : "overview";

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [filter, setFilter] = useState(searchParams.get("filter") ?? "all");
  const [manage, setManage] = useState<OverviewRow | null>(null);
  const [review, setReview] = useState<RequestRow | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [proofOpen, setProofOpen] = useState(false);

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
    setFilter(searchParams.get("filter") ?? "all");
  }, [searchParams]);

  function setTab(next: TabId) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", next);
    router.replace(`${APP_ROUTES.app.billing}?${params.toString()}`);
  }

  const filteredOverview = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return overview.rows;
    return overview.rows.filter((row) =>
      [row.clinicName, row.clinicSlug, row.planName, row.status, row.clinicId]
        .some((value) => value.toLowerCase().includes(needle)),
    );
  }, [overview.rows, query]);

  const filteredRequests = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return requests.filter((row) => {
      if (filter === "pending" && row.status !== "pending") return false;
      if (filter === "registration" && row.kind !== "registration") return false;
      if (filter === "payment" && row.kind !== "payment") return false;
      if (!needle) return true;
      return [
        row.clinicName,
        row.clinicId ?? "",
        row.reference,
        row.planName,
        row.status,
        row.detail.fullName ?? "",
        row.detail.email ?? "",
      ].some((value) => value.toLowerCase().includes(needle));
    });
  }, [requests, query, filter]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-secondary">
          Subscriptions
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {mode === "admin"
            ? "Plan oversight, clinic approvals, payment verification and payment accounts in one workspace."
            : `${clinic?.name ?? "Your clinic"} · subscription, payment submissions and payment accounts.`}
        </p>
      </div>

      {upgradeKey ? (
        <Alert>
          <AlertDescription>
            Upgrade requested: <span className="font-medium">{upgradeKey}</span>.
            Choose a plan below, then submit payment proof after transfer.
          </AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert variant={notice.ok ? "success" : "destructive"}>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-text-muted/20 pb-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTab(tab.id)}
            aria-current={activeTab === tab.id ? "page" : undefined}
            className={cn(
              "rounded-control px-3 py-2 text-sm font-medium transition-colors",
              activeTab === tab.id
                ? "bg-primary/10 text-primary"
                : "text-text-secondary hover:bg-app hover:text-text-primary",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" ? (
        <OverviewPlans
          mode={mode}
          stats={overview.stats}
          rows={filteredOverview}
          query={query}
          onQueryChange={setQuery}
          onManage={setManage}
        />
      ) : null}

      {activeTab === "requests" ? (
        <NewClinicsPayments
          mode={mode}
          rows={filteredRequests}
          query={query}
          filter={filter}
          onQueryChange={setQuery}
          onFilterChange={setFilter}
          onReview={setReview}
          onSubmitProof={() => setProofOpen(true)}
        />
      ) : null}

      {activeTab === "accounts" ? (
        <PaymentAccounts
          mode={mode}
          methods={paymentMethods}
          canSubmitProof={!!clinic?.canWrite}
          onSubmitProof={() => setProofOpen(true)}
          onNotice={setNotice}
        />
      ) : null}

      {manage ? (
        <SubscriptionDialog
          row={manage}
          mode={mode}
          plans={plans}
          onClose={() => setManage(null)}
          onNotice={setNotice}
        />
      ) : null}

      {review ? (
        <ReviewDialog
          row={review}
          mode={mode}
          onClose={() => setReview(null)}
          onNotice={setNotice}
        />
      ) : null}

      {clinic?.canWrite ? (
        <SubmitProofDialog
          open={proofOpen}
          onOpenChange={setProofOpen}
          methods={paymentMethods.filter((method) => method.active)}
          plans={plans.filter((plan) => plan.active)}
          onNotice={setNotice}
        />
      ) : null}
    </div>
  );
}
