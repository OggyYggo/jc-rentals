import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { ErrorState } from "@/components/loading/ErrorState";
import { dashboardTrips } from "@/lib/customer-dashboard";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { dashboardAction, dashboardCard, dashboardFocus, pastTripStatuses, TripCard } from "./trip-card";

const segments = [
  { key: "upcoming", label: "Upcoming", href: "/account/bookings" },
  { key: "past", label: "Past", href: "/account/bookings?segment=past" },
  { key: "rate", label: "To rate", href: "/account/bookings?segment=rate" },
] as const;

export async function DashboardTrips({ segment, view }: { segment?: string | string[]; view?: string | string[] }) {
  await connection();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const active = segment === "rate" || view === "reviews" ? "rate" : segment === "past" || view === "record" ? "past" : "upcoming";
  const { rows, error, reviewError } = await dashboardTrips(user.id);
  const trips = rows.filter(row => active === "rate" ? row.reviewable : pastTripStatuses.includes(row.status) === (active === "past"))
    .sort((a, b) => active === "upcoming" ? a.start_date.localeCompare(b.start_date) : b.end_date.localeCompare(a.end_date));
  const reviewed = view === "reviews" && !reviewError ? rows.filter(row => row.reviewed)
    .sort((a, b) => b.end_date.localeCompare(a.end_date)) : [];
  const firstPayment = trips.find(trip => trip.status === "awaiting_payment")?.id;
  return <div className="space-y-4 font-body text-[#0F2342]">
    <h1 className="font-heading text-[28px] font-bold tracking-tight">Trips</h1>
    <nav aria-label="Trip filters" className="grid grid-cols-3 gap-1 rounded-2xl bg-[#EAF4FF] p-1">
      {segments.map(({ key, label, href }) => <Link key={key} href={href} aria-current={active === key ? "page" : undefined} scroll={false}
        className={`grid min-h-11 place-items-center rounded-xl text-sm font-semibold ${dashboardFocus} ${active === key ? "bg-white text-[#0A47B1] shadow-sm" : "text-[#5B6F89]"}`}>{label}</Link>)}
    </nav>
    {error || (active === "rate" && reviewError) ? <ErrorState variant="connection" message="Couldn't load your trips."/>
      : trips.length ? trips.map(trip => <TripCard key={trip.id} trip={trip} pay={trip.id === firstPayment} rate={active === "rate"}/>)
      : <section className={`${dashboardCard} p-5 text-center`}>
        <CalendarDays size={24} aria-hidden className="mx-auto mb-2 text-[#0A47B1]"/>
        <p className="text-sm text-[#5B6F89]">{active === "upcoming" ? "No upcoming trips." : active === "past" ? "Your finished trips will appear here." : "Nothing to rate right now."}</p>
        {active === "upcoming" && <Link href="/cars" className={`${dashboardAction} mt-3`}>Find a vehicle</Link>}
      </section>}
    {!!reviewed.length && <section className="space-y-2">
      <h2 className="font-heading text-lg font-bold">Your reviews</h2>
      {reviewed.map(trip => <TripCard key={trip.id} trip={trip}/>)}
    </section>}
  </div>;
}
