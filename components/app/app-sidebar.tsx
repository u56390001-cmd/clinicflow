import { AppSidebarShell } from "@/components/app/app-sidebar-shell";
import { getCurrentClinic } from "@/lib/clinic-access";
import { DEFAULT_ROLE_PERMISSIONS, type Permission } from "@/lib/auth/rbac-config";
import { APP_NAV_SECTIONS, APP_ROUTES } from "@/lib/constants";
import {
  entitlementForPath,
  getEntitlements,
  isRouteAllowed,
} from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/server";
import type { ClinicRole } from "@/types/database";

/**
 * Roles that keep the full navigation. `owner`/`admin`/`clinic_admin` are the
 * admin tier; `staff` (Phase-1 legacy) is intentionally left unfiltered so
 * existing users see no change. Only the new granular roles are narrowed.
 */
const FULL_NAV_ROLES: readonly ClinicRole[] = [
  "owner",
  "admin",
  "clinic_admin",
  "staff",
];

/**
 * Nav destinations that require a permission. Anything absent here (Dashboard,
 * Help & Support) is always shown.
 */
const NAV_ITEM_PERMISSIONS: Record<string, Permission> = {
  [APP_ROUTES.app.appointments]: "appointments:read",
  [APP_ROUTES.app.calendar]: "appointments:read",
  [APP_ROUTES.app.inbox]: "appointments:read",
  [APP_ROUTES.app.patients]: "patients:read",
  [APP_ROUTES.app.medicalRecords]: "patients:read",
  [APP_ROUTES.app.patientBilling]: "billing:read",
  [APP_ROUTES.app.doctors]: "staff:manage",
  [APP_ROUTES.app.aiSettings]: "settings:manage",
  [APP_ROUTES.app.website]: "settings:manage",
  [APP_ROUTES.app.bookingPage]: "settings:manage",
  [APP_ROUTES.app.growthAgent]: "settings:manage",
  [APP_ROUTES.app.engagement]: "settings:manage",
  [APP_ROUTES.app.integrations]: "settings:manage",
  [APP_ROUTES.app.addons]: "settings:manage",
  [APP_ROUTES.app.whatsapp]: "settings:manage",
  [APP_ROUTES.app.billing]: "billing:read",
  [APP_ROUTES.app.settings]: "settings:manage",
};

type NavSection = {
  label: string;
  items: ReadonlyArray<{ label: string; href: string }>;
};

/**
 * Platform-admin section. These routes are not part of `APP_NAV_SECTIONS`
 * because they are only meaningful to a platform admin — a clinic member must
 * never see them.
 */
const ADMIN_NAV_SECTION: NavSection = {
  label: "Administration",
  items: [
    { label: "Subscriptions", href: APP_ROUTES.app.adminSubscriptions },
    { label: "Registrations", href: APP_ROUTES.app.adminRegistrations },
    { label: "Payment submissions", href: APP_ROUTES.app.adminBilling },
    { label: "Payment methods", href: APP_ROUTES.app.adminPaymentMethods },
  ],
};

function filterSectionsForRole(role: ClinicRole | null): readonly NavSection[] {
  if (!role || FULL_NAV_ROLES.includes(role)) {
    return APP_NAV_SECTIONS.map((section) => ({
      label: section.label,
      items: section.items.map((item) => ({ label: item.label, href: item.href })),
    }));
  }

  const allowed = new Set<Permission>(DEFAULT_ROLE_PERMISSIONS[role] ?? []);

  return APP_NAV_SECTIONS.map((section) => ({
    label: section.label,
    items: section.items
      .map((item) => ({ label: item.label, href: item.href }))
      .filter((item) => {
        const required = NAV_ITEM_PERMISSIONS[item.href];
        return !required || allowed.has(required);
      }),
  })).filter((section) => section.items.length > 0);
}

export async function AppSidebar() {
  // Role drives nav visibility. `getCurrentClinic` is React-`cache`d, so the
  // header/page have already paid for this query in the same request.
  let role: ClinicRole | null = null;
  let isPlatformAdmin = false;
  let entitlements = null;
  try {
    const supabase = await createClient();
    const access = await getCurrentClinic(supabase);
    role = access?.role ?? null;
    if (access) {
      entitlements = await getEntitlements(supabase, access.clinic.id);
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: admin } = await supabase
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      isPlatformAdmin = !!admin;
    }
  } catch {
    role = null;
  }

  const sections = filterSectionsForRole(role);

  // A module the clinic's plan does not include stays visible but locked:
  // hiding it would hide the upgrade. The link goes to the upgrade screen
  // rather than the module, so the two can never disagree.
  const withLocks = sections.map((section) => ({
    ...section,
    items: section.items.map((item) => {
      const requirement = entitlementForPath(item.href);
      const locked =
        !!requirement &&
        !!entitlements &&
        !isRouteAllowed(entitlements, item.href);

      return {
        label: item.label,
        href: locked
          ? `${APP_ROUTES.app.billing}?upgrade=${encodeURIComponent(
              requirement?.feature ?? requirement?.addon ?? item.label,
            )}`
          : item.href,
        locked,
      };
    }),
  }));

  return (
    <AppSidebarShell
      sections={
        isPlatformAdmin ? [...withLocks, ADMIN_NAV_SECTION] : withLocks
      }
    />
  );
}
