import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { APP_ROUTES } from "@/lib/constants";

export const metadata: Metadata = { title: "Subscriptions" };

export default function LegacyAdminSubscriptionsPage() {
  redirect(`${APP_ROUTES.app.billing}?tab=overview`);
}
