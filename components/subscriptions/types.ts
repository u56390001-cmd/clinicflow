import type { PaymentMethod, SubscriptionPlan } from "@/types/database";

export type WorkspaceMode = "admin" | "clinic";

export type Notice = { ok: boolean; message: string };

export type WorkspaceStats = {
  clinics: number;
  active: number;
  mrr: string;
  pending: number;
  expiring: number;
};

export type OverviewRow = {
  clinicId: string;
  clinicName: string;
  clinicSlug: string;
  subscriptionId: string | null;
  planId: string | null;
  planName: string;
  planCode: string | null;
  planPrice: number;
  planCurrency: string;
  status: string;
  periodStart: string | null;
  periodEnd: string | null;
  doctorsUsed: number;
  doctorLimit: number | null;
  doctorOverride: number | null;
  teamUsed: number;
  teamLimit: number | null;
  teamOverride: number | null;
  priceLabel: string;
};

export type RequestRow = {
  kind: "registration" | "payment";
  id: string;
  clinicName: string;
  clinicId: string | null;
  createdAt: string;
  status: string;
  amount: number;
  currency: string;
  planName: string;
  reference: string;
  detail: {
    fullName: string | null;
    email: string | null;
    phone: string | null;
    clinicPhone: string | null;
    city: string | null;
    transactionReference: string | null;
    proofFilePath: string | null;
    rejectionReason: string | null;
    notes: string | null;
    methodName: string | null;
  };
};

export type WorkspaceProps = {
  mode: WorkspaceMode;
  initialTab: string;
  upgradeKey?: string | null;
  overview: { rows: OverviewRow[]; stats: WorkspaceStats };
  requests: RequestRow[];
  paymentMethods: PaymentMethod[];
  plans: SubscriptionPlan[];
  clinic: { id: string; name: string; canWrite: boolean } | null;
};

export type TabId = "overview" | "requests" | "accounts";
