import Link from "next/link";
import { CalendarDays, CarFront, Check, ChevronRight, CircleHelp, MapPin, MessageCircle, QrCode, Star } from "lucide-react";
import { dashboardTrips } from "@/lib/customer-dashboard";
import { getCustomerProfile } from "@/lib/customer-profile";
import { pickupReminders } from "@/lib/onboarding/content";
import { paymentDeadline, paymentPeso } from "@/lib/payment-format";
import { ErrorState } from "@/components/loading/ErrorState";
import { BookingStatusChip } from "./booking-progress";
import { PaymentCountdown } from "./booking-payment-controls";
import { profileDocuments, VerificationCard } from "./profile-home";
import { dashboardAction, dashboardCard, dashboardFocus, TripCard, tripDate, tripName, TripThumbnail } from "./trip-card";

type Trip = Awaited<ReturnType<typeof dashboardTrips>>["rows"][number];

const day = 86_400_000;
const manilaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });
const pickupDays = (trip: Trip, now: number) => (Date.parse(trip.start_date) - Date.parse(manilaDay.format(now))) / day;
const reminderStatuses = ["awaiting_payment", "payment_review", "confirmed", "picked_up"];

function pickHero(trips: Trip[], now: number) {
  for (const status of reminderStatuses) {
    const matching = trips.filter(trip => trip.status === status);
    if (status === "awaiting_payment") {
      const payable = matching.filter(trip => {
        const deadline = paymentDeadline(trip);
        return !deadline || Date.parse(deadline) > now;
      }).sort((a, b) => (Date.parse(paymentDeadline(a) ?? "") || Infinity) - (Date.parse(paymentDeadline(b) ?? "") || Infinity));
      if (payable[0]) return payable[0];
    } else if (status === "confirmed") {
      const upcoming = matching.filter(trip => pickupDays(trip, now) >= 0).sort((a, b) =>
        a.start_date.localeCompare(b.start_date) || (a.pickup_time ?? "").localeCompare(b.pickup_time ?? ""));
      if (upcoming[0] || matching[0]) return upcoming[0] ?? matching[0];
    } else if (matching[0]) return matching[0];
  }
}

function Hero({ trip, now, pickup }: { trip?: Trip; now: number; pickup?: { pickup_location: string | null; pickup_time: string | null; contact_phone: string | null } | null }) {
  if (!trip) return <section className="rounded-3xl bg-[#0A3D91] p-5 text-white">
    <MapPin size={24} aria-hidden/>
    <h2 className="mt-2 font-heading text-2xl font-bold">Where to in Bohol?</h2>
    <Link href="/cars" className={`mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-[#0A3D91] ${dashboardFocus}`}>Find a vehicle</Link>
  </section>;

  const href = `/account/bookings/${trip.id}`;
  const deadline = paymentDeadline(trip);
  const paying = trip.status === "awaiting_payment";
  const confirmed = trip.status === "confirmed";
  const review = trip.status === "payment_review";
  const days = pickupDays(trip, now);
  const time = pickup?.pickup_time ?? trip.pickup_time;
  const phone = pickup?.contact_phone?.replace(/[^+0-9]/g, "");
  const place = pickup?.pickup_location ?? trip.pickup_location;
  return <section className={`${dashboardCard} space-y-3 p-5`}>
    {paying && deadline ? <PaymentCountdown deadline={deadline} now={now} home/> : <BookingStatusChip status={trip.status} mobile/>}
    <div className="flex items-center gap-3">
      <TripThumbnail car={trip.car}/>
      <div className="min-w-0 flex-1">
        {confirmed && days >= 0 && <p className="text-[13px] font-semibold text-[#12703A]">{days === 0 ? "Pickup today" : `Pickup in ${days} ${days === 1 ? "day" : "days"}`}</p>}
        <h2 className="break-words font-heading text-xl font-bold">{tripName(trip.car)}</h2>
        <p className="text-sm text-[#5B6F89]">{confirmed ? tripDate(trip.start_date) : trip.status === "picked_up" ? `Return ${tripDate(trip.end_date)}` : `${tripDate(trip.start_date)} – ${tripDate(trip.end_date)}`}
          {confirmed && time && ` · ${time.slice(0, 5)}`}</p>
      </div>
      {confirmed && <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#EAF4FF] text-[#0A3D91]"><QrCode size={28} aria-hidden/></span>}
    </div>
    {(paying || confirmed) && <p className="flex gap-2 text-sm text-[#5B6F89]"><MapPin size={16} aria-hidden className="mt-0.5 shrink-0"/>{place || "Pickup location to be confirmed"}</p>}
    {paying && <p className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[#E3EEF9] pt-3 text-sm"><span className="text-[#5B6F89]">Due now</span><strong className="text-xl">{paymentPeso(Number(trip.amount_due_now))}</strong></p>}
    {review ? <div><p className="font-semibold">Waiting for owner to confirm</p><p className="text-sm text-[#5B6F89]">We’ll notify you.</p></div>
      : <div className="flex gap-2">
        <Link prefetch={confirmed ? false : undefined} href={paying ? `${href}/pay` : confirmed ? `${href}/pickup` : href} className={`${dashboardAction} flex-1`}>
          {paying ? "Pay now" : confirmed ? "Show pickup pass" : "View booking"}
        </Link>
        {confirmed && phone && <a href={`sms:${phone}`} aria-label="Message owner" className={`grid size-11 shrink-0 place-items-center rounded-full bg-[#EAF4FF] text-[#0A47B1] ${dashboardFocus}`}><MessageCircle size={20} aria-hidden/></a>}
      </div>}
  </section>;
}

export async function DashboardHome() {
  const profile = await getCustomerProfile({ partial: true });
  const { db, user } = profile;
  const [trips, selfie] = await Promise.all([
    dashboardTrips(user.id),
    db.from("customer_selfies").select("status").eq("customer_id", user.id).maybeSingle(),
  ]);
  const sorted = trips.rows.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const hero = pickHero(sorted, trips.now);
  const upcoming = sorted.filter(row => row.status === "confirmed").map(row => pickupDays(row, trips.now)).some(days => days >= 0 && days <= 3);
  const { data: pickup } = hero?.status === "confirmed" ? await db.rpc("customer_booking_pickup", { p_booking_id: hero.id })
    .maybeSingle<{ pickup_location: string | null; pickup_time: string | null; contact_phone: string | null }>() : { data: null };
  const rest = sorted.filter(row => row.id !== hero?.id).sort((a, b) => Number(b.status === "awaiting_payment") - Number(a.status === "awaiting_payment")).slice(0, 3);
  const canRate = sorted.some(row => row.reviewable);
  const firstName = profile.fullName.split(/\s+/)[0];
  const documents = { ...profile, selfieStatus: selfie.data?.status, selfieUnavailable: Boolean(selfie.error) };
  const doc = profileDocuments(documents);
  const onboarding = !trips.error && !sorted.length && doc.approved < 3 && !profile.profileUnavailable;
  const actions = [
    { href: "/cars", label: "Find a vehicle", Icon: CarFront },
    { href: canRate ? "/account/bookings?segment=rate" : "/account/bookings", label: canRate ? "Rate a trip" : "My trips", Icon: canRate ? Star : CalendarDays },
    { href: "/contact", label: "Help", Icon: CircleHelp },
  ];
  const steps = [
    { label: "Account created", done: true },
    { label: "Upload license and ID", done: doc.bookingDocuments.every(status => status === "Approved" || status === "Under review") },
    { label: "Add selfie with ID", done: doc.selfie === "Approved" || doc.selfie === "Under review" },
  ];
  return <div className="space-y-5 font-body text-[#0F2342]">
    <div><p className="text-sm text-[#5B6F89]">{new Intl.DateTimeFormat("en-PH", { dateStyle: "full", timeZone: "Asia/Manila" }).format(trips.now)}</p>
      <h1 className="break-words font-heading text-[30px] font-bold tracking-tight">{firstName ? `Hi, ${firstName}` : "Welcome"}</h1></div>
    {trips.error ? <ErrorState variant="connection" message="Couldn't load your trips."/> : <Hero trip={hero} now={trips.now} pickup={pickup}/>}
    <nav aria-label="Quick actions" className="grid grid-cols-3 gap-2">
      {actions.map(({ href, label, Icon }) => <Link key={label} href={href} className={`${dashboardCard} ${dashboardFocus} flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-[13px] font-semibold text-[#0A3D91]`}><Icon size={21} aria-hidden/>{label}</Link>)}
    </nav>
    {profile.profileUnavailable ? <ErrorState variant="connection" message="Couldn't load verification details."/> : onboarding
      ? <Link href="/account/profile?section=documents" className={`${dashboardCard} ${dashboardFocus} block p-4`}>
          <h2 className="flex items-center justify-between font-heading font-bold">Get ready in 3 steps <ChevronRight size={18} aria-hidden/></h2>
          <ol className="mt-3 space-y-2 text-sm">{steps.map(({ label, done }, index) => <li key={label} className="flex items-center gap-2">
            <span aria-hidden className={`grid size-6 place-items-center rounded-full ${done ? "bg-[#E3F7EA] text-[#12703A]" : "bg-[#EAF4FF] text-[#0A3D91]"}`}>{done ? <Check size={15}/> : index + 1}</span>
            {label}{done && <span className="sr-only"> (done)</span>}
          </li>)}</ol>
        </Link> : <VerificationCard {...documents}/>}
    {!!rest.length && <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-heading text-lg font-bold">Your trips</h2><Link href="/account/bookings" className={`inline-flex min-h-11 items-center px-1 text-sm font-semibold text-[#0A47B1] ${dashboardFocus}`}>See all</Link></div>
      {rest.map(trip => <TripCard key={trip.id} trip={trip}/>)}
    </section>}
    {upcoming && <section className={`${dashboardCard} p-4`}><h2 className="font-heading font-bold">Next steps</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{pickupReminders.map(line => <li key={line}>{line}</li>)}</ul></section>}
  </div>;
}
