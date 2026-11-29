import { Suspense } from "react";
import { DashboardTrips } from "@/components/customer/dashboard-trips";
import { DashboardSkeleton } from "@/components/customer/dashboard-skeleton";
import { LegacyBookings } from "@/components/customer/legacy-bookings";
import { SupabaseSetupNotice } from "@/components/customer/setup-notice";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const instant = false;

type Search = { review?: string | string[]; view?: string | string[]; segment?: string | string[] };

export default async function CustomerBookingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice/>;
  const params = await searchParams;
  if (typeof params.review === "string") return <LegacyBookings searchParams={searchParams}/>;
  return <>
    <div className="hidden md:block"><Suspense fallback={<DashboardSkeleton label="Loading your bookings"/>}><LegacyBookings searchParams={searchParams}/></Suspense></div>
    <div className="md:hidden"><Suspense fallback={<DashboardSkeleton label="Loading your trips"/>}><DashboardTrips {...params}/></Suspense></div>
  </>;
}
