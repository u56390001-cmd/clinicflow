import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { APP_ROUTES } from "@/lib/constants";

export const metadata: Metadata = { title: "Payment submissions" };

export default function LegacyAdminBillingPage() {
  redirect(`${APP_ROUTES.app.billing}?tab=requests`);
}
