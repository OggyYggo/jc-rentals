import "server-only";

import { cache } from "react";
import { customerBookings, customerBookingStatus } from "@/lib/customer-bookings";
import { canReviewTrip } from "@/lib/reviews/eligibility";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dashboardTrips = cache(async (userId: string) => {
  await connection();
  const db = await createClient();
  const [bookings, reviews] = await Promise.all([
    customerBookings(db, userId),
    db.from("reviews").select("booking_id").eq("customer_id", userId),
  ]);
  const reviewed = new Set(reviews.data?.map(row => row.booking_id));
  const now = Date.now();
  const rows = (bookings.data ?? []).map(row => ({
    ...row,
    car: (Array.isArray(row.car) ? row.car[0] : row.car) ?? null,
    status: customerBookingStatus(row.status, row.payments),
    reviewed: reviewed.has(row.id),
    reviewable: !reviews.error && !reviewed.has(row.id) && canReviewTrip(row, row.end_date, now),
  }));
  return { rows, error: bookings.error, reviewError: reviews.error, now };
});

export const unreadCustomerAlerts = cache(async (userId: string) => {
  await connection();
  const db = await createClient();
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
    .eq("user_id", userId).is("read_at", null);
  return count ?? undefined;
});

