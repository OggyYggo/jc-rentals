import type { SupabaseClient } from "@supabase/supabase-js";

export async function unavailableCars(db: SupabaseClient, ids: string[], from: string, to: string) {
  const [{ data: blocks, error: blocksError }, { data: bookings, error: bookingsError }] = await Promise.all([
    db
      .from("public_car_blocked_dates")
      .select("car_id")
      .in("car_id", ids)
      .lte("start_date", to)
      .gte("end_date", from),
    db
      .from("public_car_booking_dates")
      .select("car_id")
      .in("car_id", ids)
      .lte("start_date", to)
      .gte("end_date", from),
  ]);
  if (blocksError || bookingsError) throw blocksError ?? bookingsError;
  return new Set([...(blocks ?? []), ...(bookings ?? [])].map((item) => item.car_id));
}
