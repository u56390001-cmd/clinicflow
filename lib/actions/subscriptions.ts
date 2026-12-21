"use server";

import { createClient } from "@/lib/supabase/server";
import { subscriptionUpdateSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type TypedClient = SupabaseClient<Database>;

async function isPlatformAdmin(
  supabase: TypedClient,
  userId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return !!data;
}

/**
 * Platform-admin-only subscription maintenance. Period and seat overrides are
 * deliberately server-authoritative: clinic members cannot call this action.
 */
export async function updateSubscriptionAction(
  _prevState: ActionResult<string> | null,
  formData: FormData,
): Promise<ActionResult<string>> {
  const parsed = subscriptionUpdateSchema.safeParse({
    subscriptionId: formData.get("subscriptionId") ?? "",
    planId: formData.get("planId") ?? "",
    status: formData.get("status") ?? "",
    currentPeriodStart: formData.get("currentPeriodStart") ?? "",
    currentPeriodEnd: formData.get("currentPeriodEnd") ?? "",
    doctorSeats: formData.get("doctorSeats") ?? "",
    teamSeats: formData.get("teamSeats") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "Check the subscription details and try again.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "You must be signed in." };
  if (!(await isPlatformAdmin(supabase, user.id))) {
    return { ok: false, message: "You don't have platform admin access." };
  }

  const values = parsed.data;
  const { data: current, error: currentError } = await supabase
    .from("subscriptions")
    .select("id, plan_id, status, current_period_start, current_period_end, doctor_seat_override, team_seat_override")
    .eq("id", values.subscriptionId)
    .maybeSingle();
  if (currentError || !current) {
    return { ok: false, message: "Subscription not found." };
  }

  const { data: plan, error: planError } = await supabase
    .from("subscription_plans")
    .select("id, active")
    .eq("id", values.planId)
    .maybeSingle();
  if (planError || !plan) {
    return { ok: false, message: "Selected plan was not found." };
  }

  const { error: updateError } = await supabase
    .from("subscriptions")
    .update({
      plan_id: values.planId,
      status: values.status,
      current_period_start: values.currentPeriodStart,
      current_period_end: values.currentPeriodEnd,
      doctor_seat_override: values.doctorSeatOverride,
      team_seat_override: values.teamSeatOverride,
      updated_at: new Date().toISOString(),
    })
    .eq("id", values.subscriptionId);
  if (updateError) {
    return { ok: false, message: "Failed to update the subscription." };
  }

  await supabase.from("billing_events").insert({
    subscription_id: values.subscriptionId,
    payment_submission_id: null,
    event_type: "subscription_updated",
    actor_user_id: user.id,
    metadata: {
      note: values.note,
      before: {
        plan_id: current.plan_id,
        status: current.status,
        current_period_start: current.current_period_start,
        current_period_end: current.current_period_end,
        doctor_seat_override: current.doctor_seat_override,
        team_seat_override: current.team_seat_override,
      },
      after: {
        plan_id: values.planId,
        status: values.status,
        current_period_start: values.currentPeriodStart,
        current_period_end: values.currentPeriodEnd,
        doctor_seat_override: values.doctorSeatOverride,
        team_seat_override: values.teamSeatOverride,
      },
      plan_active: plan.active,
    },
  });

  return { ok: true, data: values.subscriptionId };
}
