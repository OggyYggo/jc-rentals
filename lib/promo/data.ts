import "server-only";
import { cache } from "react";
import { createClient, createPublicServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { carPhotoUrl } from "@/lib/car-photo";
import { agentRefPattern } from "@/lib/agents/model";

export async function canAccessPromoKit() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role === "admin") return true;
  if (profile?.role !== "owner") return false;
  const { data: owner } = await supabase.from("owners").select("id").eq("profile_id", user.id).eq("is_active", true).maybeSingle();
  return !!owner;
}

export const getPublicPromoCar = cache(async (carId: string) => {
  if (!isSupabaseConfigured()) return null;
  const supabase = createPublicServerClient();
  const { data } = await supabase
    .from("cars")
    .select("id,owner_id,brand,model,year,seats,transmission,car_type,vehicle_type,engine_cc,helmets_included,is_active,allows_self_drive,allows_with_driver,short_code,car_photos(path,thumb_path,sort_order),car_rates(mode,daily_rate)")
    .eq("id", carId)
    .eq("is_active", true)
    .maybeSingle();

  if (!data) return null;
  const photos = [...(data.car_photos ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return {
    ...data,
    owner: null,
    photos,
    photoUrl: carPhotoUrl(photos[0]?.thumb_path ?? photos[0]?.path),
    rates: data.car_rates ?? [],
  };
});

export function lowestDailyRate(
  car: { allows_self_drive: boolean; allows_with_driver: boolean },
  rates: { mode: string; daily_rate: number }[],
) {
  const prices = rates
    .filter(({ mode }) => (mode === "self_drive" && car.allows_self_drive) || (mode === "with_driver" && car.allows_with_driver))
    .map(({ daily_rate }) => Number(daily_rate))
    .filter(price => Number.isFinite(price) && price > 0);
  return prices.length ? Math.min(...prices) : undefined;
}

export function normalizePromoAgentRef(value: string | null | undefined) {
  return value && agentRefPattern.test(value) ? value.toLowerCase() : undefined;
}

export async function publicPromoDailyRate(car: NonNullable<Awaited<ReturnType<typeof getPublicPromoCar>>>, ref?: string) {
  const base = lowestDailyRate(car, car.rates);
  if (!ref || base === undefined) return base;

  const modes = (["self_drive", "with_driver"] as const)
    .filter(mode => mode === "self_drive" ? car.allows_self_drive : car.allows_with_driver);
  const db = createPublicServerClient();
  const quotes = await Promise.all(modes.map(mode => db.rpc("agent_listing_quote", {
    p_ref: ref, p_car: car.id, p_mode: mode,
  }).select("daily_rate").maybeSingle()));
  // Missing rows mean the referral does not apply. A lookup error leaves the price unknown.
  if (quotes.some(({ error }) => error)) return undefined;
  const rates = quotes.flatMap(({ data }, index) => data ? [{ mode: modes[index], daily_rate: data.daily_rate }] : []);
  return lowestDailyRate(car, rates) ?? base;
}

export async function loadCarForPromo(carId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || !["owner", "admin"].includes(profile.role)) return null;

  const { data: car } = await supabase
    .from("cars")
    .select("id,owner_id,brand,model,year,seats,transmission,car_type,vehicle_type,engine_cc,helmets_included,is_active,allows_self_drive,allows_with_driver,short_code,owner:owners(business_name),car_photos(path,thumb_path,sort_order),car_rates(mode,daily_rate)")
    .eq("id", carId)
    .eq("is_active", true)
    .maybeSingle();
  if (!car) return null;

  if (profile.role === "owner") {
    const { data: owner } = await supabase.from("owners").select("id").eq("profile_id", user.id).eq("is_active", true).maybeSingle();
    if (!owner || owner.id !== car.owner_id) return null;
  }

  const owner = Array.isArray(car.owner) ? car.owner[0] : car.owner;
  const photos = [...(car.car_photos ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return {
    ...car,
    owner,
    photos,
    photoUrl: carPhotoUrl(photos[0]?.thumb_path ?? photos[0]?.path),
    rates: car.car_rates ?? [],
  };
}

export type PromoCar = NonNullable<Awaited<ReturnType<typeof loadCarForPromo>>>;
