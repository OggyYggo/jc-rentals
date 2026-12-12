import "server-only";

import { getOwnerContext } from "@/lib/owner-context";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasStartingCredits, qrChecklistState, vehicleSetupIssues } from "./checklist";

import { ownerListingIssue, type OwnerListingStatus } from "./listing";

type Context = Awaited<ReturnType<typeof getOwnerContext>>;
type History = {
  archived_at: string | null;
  payment_qr_path: string | null;
  payment_qr_verified: boolean;
  onboarding_dismissed_at: string | null;
  onboarding_tour_seen_at: string | null;
  listing_ready_seen_at: string | null;
  guide_confirm_deposit_seen_at: string | null;
};

export async function readMinimum({ supabase }: Context) {
  const { data, error } = await supabase.from("owner_payment_settings").select("value").eq("key", "min_credit_to_list").maybeSingle();
  if (error) { console.warn("Could not read onboarding credit minimum."); return null; }
  return Number(data?.value ?? 500);
}

export async function readReviewHours() {
  const result = await createAdminClient()?.from("settings").select("value").eq("key", "payment_review_hours").maybeSingle();
  if (!result || result.error) { console.warn("Could not read onboarding review window."); return null; }
  return Number(result.data?.value ?? 12);
}

export async function readOwnerOnboarding(context: Context) {
  const { supabase, owner } = context;
  const { data: history, error } = await supabase.from("owners")
    .select("archived_at,payment_qr_path,payment_qr_verified,onboarding_dismissed_at,onboarding_tour_seen_at,guide_confirm_deposit_seen_at,listing_ready_seen_at")
    .eq("id", owner.id).maybeSingle<History>();
  if (error) console.warn("Could not read owner onboarding history.");
  const showChecklist = !history?.archived_at && !history?.onboarding_dismissed_at;

  const [options, cars, readiness, claims, reviewHours] = await Promise.all([
    supabase.from("owner_payment_options").select("is_active,qr_path,verified,rejection_reason").eq("owner_id", owner.id),
    supabase.from("cars").select("id,is_active,car_photos(id),car_rates(daily_rate)").eq("owner_id", owner.id),
    supabase.rpc("owner_listing_status").maybeSingle<OwnerListingStatus>(),
    supabase.auth.getClaims(),
    history && !history.onboarding_tour_seen_at ? readReviewHours() : null,
  ]);
  if (options.error) console.warn("Could not read onboarding payment options.");
  if (cars.error) console.warn("Could not read onboarding vehicles.");
  if (readiness.error) console.warn("Could not read onboarding listing readiness.");
  const minimum = readiness.data?.minimum ?? null;
  const available = readiness.data?.available ?? null;
  const listingIssue = ownerListingIssue(readiness.data);
  const vehicleIssues = cars.error ? [{ kind: "unknown" } as const] : vehicleSetupIssues(cars.data ?? []);
  const qr: ReturnType<typeof qrChecklistState> = options.error ? null : qrChecklistState(options.data ?? [], history);

  return {
    ownerId: owner.id,
    sessionId: typeof claims.data?.claims.session_id === "string" ? claims.data.claims.session_id : null,
    currentOwner: owner.is_active,
    qr,
    vehicle: cars.error ? null : Boolean(cars.data?.length),
    listingIssue,
    vehicleIssues,
    activeVehicle: Boolean(cars.data?.some(car => car.is_active)),
    listingReadySeen: Boolean(history?.listing_ready_seen_at),
    showChecklist,
    credits: hasStartingCredits(owner.fee_mode === "invoice", available, minimum),
    guide: history ? Boolean(history.guide_confirm_deposit_seen_at) : null,
    canList: !listingIssue && !vehicleIssues.length,
    completionEnabled: Boolean(history),
    tour: Boolean(showChecklist && history && !history.onboarding_tour_seen_at),
    invoice: owner.fee_mode === "invoice",
    minimum,
    reviewHours,
  };
}
