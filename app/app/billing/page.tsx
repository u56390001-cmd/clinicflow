import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SubscriptionsWorkspace } from "@/components/subscriptions/subscriptions-workspace";
import type { OverviewRow, RequestRow, WorkspaceStats } from "@/components/subscriptions/types";
import { canWriteClinic, getCurrentClinic } from "@/lib/clinic-access";
import { APP_ROUTES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils/currency";
import type {
  PaymentMethod,
  PaymentSubmission,
  RegistrationRequest,
  Subscription,
  SubscriptionPlan,
} from "@/types/database";

export const metadata: Metadata = { title: "Subscriptions" };

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

type PlanJoin = {
  id: string;
  code: string;
  name: string;
  price: number;
  currency: string;
  limits: { doctor_seats?: number | null; team_seats?: number | null };
};

type SubscriptionJoin = Subscription & {
  plan: PlanJoin | PlanJoin[] | null;
};

type ClinicSummary = { id: string; name: string; slug: string };

function planOf(value: PlanJoin | PlanJoin[] | null | undefined): PlanJoin | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function grantsAccess(status: string, periodEnd: string | null): boolean {
  if (!["active", "approved", "expiring"].includes(status)) return false;
  if (!periodEnd) return true;
  return new Date(periodEnd).getTime() > Date.now();
}

function daysUntil(value: string | null): number | null {
  if (!value) return null;
  const target = new Date(value).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / 86_400_000);
}

function toOverviewRow(
  subscription: SubscriptionJoin,
  clinic: ClinicSummary,
  plan: PlanJoin | null,
  doctorsUsed: number,
  teamUsed: number,
): OverviewRow {
  const doctorLimit = subscription.doctor_seat_override ?? plan?.limits?.doctor_seats ?? null;
  const teamLimit = subscription.team_seat_override ?? plan?.limits?.team_seats ?? null;
  return {
    clinicId: clinic.id,
    clinicName: clinic.name,
    clinicSlug: clinic.slug,
    subscriptionId: subscription.id,
    planId: subscription.plan_id,
    planName: plan?.name ?? "No plan",
    planCode: plan?.code ?? null,
    planPrice: Number(plan?.price ?? 0),
    planCurrency: plan?.currency ?? "PKR",
    status: subscription.status,
    periodStart: subscription.current_period_start,
    periodEnd: subscription.current_period_end,
    doctorsUsed,
    doctorLimit,
    doctorOverride: subscription.doctor_seat_override,
    teamUsed,
    teamLimit,
    teamOverride: subscription.team_seat_override,
    priceLabel: formatCurrency(plan?.price ?? 0, plan?.currency ?? "PKR"),
  };
}

function countByClinic(rows: Array<{ clinic_id: string }>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.clinic_id, (counts.get(row.clinic_id) ?? 0) + 1);
  }
  return counts;
}

async function loadPlans(supabase: SupabaseServerClient): Promise<SubscriptionPlan[]> {
  const { data } = await supabase
    .from("subscription_plans")
    .select("*")
    .order("name", { ascending: true });
  return (data ?? []) as SubscriptionPlan[];
}

function toRequestRows(
  registrations: RegistrationRequest[],
  submissions: PaymentSubmission[],
  plans: SubscriptionPlan[],
  clinics: ClinicSummary[],
  subscriptions: Subscription[],
  methods: PaymentMethod[],
): RequestRow[] {
  const planMap = new Map(plans.map((plan) => [plan.id, plan.name]));
  const clinicMap = new Map(clinics.map((clinic) => [clinic.id, clinic]));
  const subscriptionPlanMap = new Map(
    subscriptions.map((subscription) => [subscription.id, subscription.plan_id]),
  );
  const methodMap = new Map(methods.map((method) => [method.id, method.name]));

  const registrationRows: RequestRow[] = registrations.map((row) => ({
    kind: "registration",
    id: row.id,
    clinicName: row.clinic_name,
    clinicId: row.clinic_id,
    createdAt: row.created_at,
    status: row.status,
    amount: Number(row.amount),
    currency: row.currency,
    planName: planMap.get(row.plan_id) ?? "Unknown plan",
    reference: row.reference_code,
    detail: {
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      clinicPhone: row.phone,
      city: row.clinic_address,
      transactionReference: row.transaction_reference,
      proofFilePath: row.proof_file_path,
      rejectionReason: row.rejection_reason,
      notes: row.notes,
      methodName: methodMap.get(row.payment_method_id) ?? null,
    },
  }));

  const paymentRows: RequestRow[] = submissions.map((row) => ({
    kind: "payment",
    id: row.id,
    clinicName: clinicMap.get(row.clinic_id)?.name ?? "Clinic",
    clinicId: row.clinic_id,
    createdAt: row.created_at,
    status: row.status,
    amount: Number(row.amount),
    currency: row.currency,
    planName:
      planMap.get(row.plan_id ?? subscriptionPlanMap.get(row.subscription_id) ?? "") ??
      "Unknown plan",
    reference: row.transaction_reference,
    detail: {
      fullName: row.sender_name,
      email: null,
      phone: row.sender_phone,
      clinicPhone: null,
      city: null,
      transactionReference: row.transaction_reference,
      proofFilePath: row.proof_file_path,
      rejectionReason: row.rejection_reason,
      notes: row.notes,
      methodName: methodMap.get(row.payment_method_id) ?? null,
    },
  }));

  return [...registrationRows, ...paymentRows].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function statsFrom(
  rows: OverviewRow[],
  requests: RequestRow[],
  clinicCount: number,
  mrrCurrency: string,
): WorkspaceStats {
  const activeRows = rows.filter((row) => grantsAccess(row.status, row.periodEnd));
  const mrr = activeRows.reduce((total, row) => total + row.planPrice, 0);
  return {
    clinics: clinicCount,
    active: activeRows.length,
    mrr: formatCurrency(mrr, mrrCurrency),
    pending: requests.filter((row) => row.status === "pending").length,
    expiring: activeRows.filter((row) => {
      const days = daysUntil(row.periodEnd);
      return days !== null && days >= 0 && days <= 14;
    }).length,
  };
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    upgrade?: string;
  }>;
}) {
  const { tab, upgrade } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(APP_ROUTES.auth.login);

  const [{ data: adminRow }, access] = await Promise.all([
    supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    getCurrentClinic(supabase),
  ]);
  const isAdmin = !!adminRow;

  if (!isAdmin && !access) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-secondary">
            Subscriptions
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Select or create a clinic to manage subscriptions.
          </p>
        </div>
        <div className="rounded-card border border-text-muted/20 bg-surface p-8 text-center text-sm text-text-secondary">
          No clinic is linked to your account yet.
        </div>
      </div>
    );
  }

  const plans = await loadPlans(supabase);
  let overviewRows: OverviewRow[] = [];
  let requests: RequestRow[] = [];
  let paymentMethods: PaymentMethod[] = [];
  let clinicCount = 0;
  let mrrCurrency = "PKR";
  const allSubscriptions: Subscription[] = [];
  let allMethods: PaymentMethod[] = [];

  if (isAdmin) {
    const [
      { data: clinics },
      { data: subscriptions },
      { data: doctorRows },
      { data: memberRows },
      { data: registrations },
      { data: submissions },
      { data: methods },
    ] = await Promise.all([
      supabase
        .from("clinics")
        .select("id, name, slug")
        .order("name", { ascending: true }),
      supabase
        .from("subscriptions")
        .select(
          "id, clinic_id, plan_id, status, current_period_start, current_period_end, doctor_seat_override, team_seat_override, created_at, plan:subscription_plans(id, code, name, price, currency, limits)",
        )
        .order("created_at", { ascending: false }),
      supabase.from("doctors").select("clinic_id"),
      supabase.from("clinic_members").select("clinic_id"),
      supabase
        .from("registration_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("payment_submissions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("payment_methods")
        .select("*")
        .order("sort_order", { ascending: true }),
    ]);

    const clinicRows = (clinics ?? []) as ClinicSummary[];
    const subscriptionRows = (subscriptions ?? []) as unknown as SubscriptionJoin[];
    const registrationRows = (registrations ?? []) as RegistrationRequest[];
    const submissionRows = (submissions ?? []) as PaymentSubmission[];
    const methodRows = (methods ?? []) as PaymentMethod[];
    const clinicMap = new Map(clinicRows.map((clinic) => [clinic.id, clinic]));
    const doctorCounts = countByClinic((doctorRows ?? []) as Array<{ clinic_id: string }>);
    const memberCounts = countByClinic((memberRows ?? []) as Array<{ clinic_id: string }>);
    const latestByClinic = new Map<string, SubscriptionJoin>();

    for (const row of subscriptionRows) {
      if (!latestByClinic.has(row.clinic_id)) latestByClinic.set(row.clinic_id, row);
    }

    overviewRows = [...latestByClinic.entries()]
      .map(([clinicId, subscription]) => {
        const clinic = clinicMap.get(clinicId);
        if (!clinic) return null;
        return toOverviewRow(
          subscription,
          clinic,
          planOf(subscription.plan),
          doctorCounts.get(clinicId) ?? 0,
          memberCounts.get(clinicId) ?? 0,
        );
      })
      .filter((row): row is OverviewRow => row !== null)
      .slice(0, 100);

    allSubscriptions.push(...subscriptionRows);
    allMethods = methodRows;
    paymentMethods = methodRows;
    clinicCount = clinicRows.length;
    mrrCurrency = plans.find((plan) => plan.active)?.currency ?? "PKR";
    requests = toRequestRows(
      registrationRows,
      submissionRows,
      plans,
      clinicRows,
      subscriptionRows,
      methodRows,
    );
  } else if (access) {
    const clinic = access.clinic;
    const [
      { data: subscription },
      { data: doctorRows },
      { data: memberRows },
      { data: submissions },
      { data: methods },
    ] = await Promise.all([
      supabase
        .from("subscriptions")
        .select(
          "id, clinic_id, plan_id, status, current_period_start, current_period_end, doctor_seat_override, team_seat_override, created_at, plan:subscription_plans(id, code, name, price, currency, limits)",
        )
        .eq("clinic_id", clinic.id)
        .maybeSingle(),
      supabase.from("doctors").select("clinic_id").eq("clinic_id", clinic.id),
      supabase.from("clinic_members").select("clinic_id").eq("clinic_id", clinic.id),
      supabase
        .from("payment_submissions")
        .select("*")
        .eq("clinic_id", clinic.id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("payment_methods")
        .select("*")
        .eq("active", true)
        .order("sort_order", { ascending: true }),
    ]);

    const subscriptionRow = subscription as unknown as SubscriptionJoin | null;
    const clinicSummary: ClinicSummary = {
      id: clinic.id,
      name: clinic.name,
      slug: clinic.slug,
    };
      if (subscriptionRow) {
        overviewRows = [
          toOverviewRow(
            subscriptionRow,
            clinicSummary,
            planOf(subscriptionRow.plan),
            (doctorRows ?? []).length,
            (memberRows ?? []).length,
          ),
        ];
        allSubscriptions.push(subscriptionRow);
      }
    const methodRows = (methods ?? []) as PaymentMethod[];
    allMethods = methodRows;
    paymentMethods = methodRows;
    clinicCount = 1;
    mrrCurrency =
      planOf(subscriptionRow?.plan)?.currency ??
      plans.find((plan) => plan.active)?.currency ??
      "PKR";
    requests = toRequestRows(
      [],
      (submissions ?? []) as PaymentSubmission[],
      plans,
      [clinicSummary],
      allSubscriptions,
      allMethods,
    );
  }

  return (
    <SubscriptionsWorkspace
      mode={isAdmin ? "admin" : "clinic"}
      initialTab={tab ?? "overview"}
      upgradeKey={upgrade ?? null}
      overview={{
        rows: overviewRows,
        stats: statsFrom(overviewRows, requests, clinicCount, mrrCurrency),
      }}
      requests={requests}
      paymentMethods={paymentMethods}
      plans={plans}
      clinic={
        access
          ? {
              id: access.clinic.id,
              name: access.clinic.name,
              canWrite: canWriteClinic(access.role),
            }
          : null
      }
    />
  );
}
