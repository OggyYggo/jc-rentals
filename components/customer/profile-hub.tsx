import { ProfileHome } from "@/components/customer/profile-home";
import { dashboardTrips } from "@/lib/customer-dashboard";
import type { createClient } from "@/lib/supabase/server";
import { hasStaffMembership } from "@/lib/staff/context";

export async function ProfileHub({ db, userId, name, email, joinedAt, hasLicense, hasId, verification, profileUnavailable }: {
  db: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  name: string;
  email?: string;
  joinedAt?: string;
  hasLicense: boolean;
  hasId: boolean;
  verification: string;
  profileUnavailable: boolean;
}) {
  const [selfie, trips, handoverStaff] = await Promise.all([
    db.from("customer_selfies").select("status").eq("customer_id", userId).maybeSingle(),
    dashboardTrips(userId),
    hasStaffMembership(db,userId),
  ]);
  return <ProfileHome name={name} email={email} joinedAt={joinedAt} hasLicense={hasLicense} hasId={hasId} handoverStaff={handoverStaff}
    verification={verification} profileUnavailable={profileUnavailable} selfieStatus={selfie.data?.status} selfieUnavailable={Boolean(selfie.error)}
    tripsToRate={trips.error || trips.reviewError ? null : trips.rows.filter(row => row.reviewable).length}
  />;
}
