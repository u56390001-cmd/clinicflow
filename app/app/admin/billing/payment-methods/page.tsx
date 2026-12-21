import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { APP_ROUTES } from "@/lib/constants";

export const metadata: Metadata = { title: "Payment methods" };

export default function LegacyAdminPaymentMethodsPage() {
  redirect(`${APP_ROUTES.app.billing}?tab=accounts`);
}
