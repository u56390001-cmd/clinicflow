"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { DialogContent } from "@/components/ui/dialog";
import {
  PAYMENT_STATUS_META,
  REGISTRATION_STATUS_META,
  SUBSCRIPTION_STATUS_META,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toDateInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function seatLabel(value: number | null | undefined): string {
  return value === null || value === undefined ? "Unlimited" : String(value);
}

export function StatusBadge({ status }: { status: string }) {
  const meta =
    (SUBSCRIPTION_STATUS_META[status] as { label: string; badge: string } | undefined) ??
    (PAYMENT_STATUS_META[status] as { label: string; badge: string } | undefined) ??
    (REGISTRATION_STATUS_META[status] as { label: string; badge: string } | undefined) ?? {
      label: status.replaceAll("_", " "),
      badge: "bg-app text-text-secondary ring-text-muted/20",
    };

  return (
    <Badge
      className={cn(
        "rounded-pill px-2.5 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset",
        meta.badge,
      )}
    >
      {meta.label}
    </Badge>
  );
}

export function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
        {label}
      </p>
      <div className="mt-1 break-words text-sm text-text-primary">{value || "—"}</div>
    </div>
  );
}

export function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-card border border-text-muted/20 bg-surface p-4">
      <div className="flex items-center gap-2 text-text-muted">
        <Icon aria-hidden="true" className="size-4" />
        <p className="text-xs font-semibold uppercase tracking-wide">{label}</p>
      </div>
      <p className="mt-2 truncate text-xl font-semibold text-secondary">{value}</p>
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h2 className="text-base font-semibold text-secondary">{title}</h2>
        <p className="mt-1 text-sm text-text-secondary">{description}</p>
      </div>
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function SideDrawer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <DialogContent
      className={cn(
        "left-auto right-0 top-0 flex h-dvh max-h-none w-full max-w-xl translate-x-0 translate-y-0 rounded-none border-y-0 border-r-0 p-0 data-[state=open]:animate-drawer-in",
        className,
      )}
    >
      {children}
    </DialogContent>
  );
}
