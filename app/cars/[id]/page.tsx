import { paymentProviders, type PaymentProvider } from "@/lib/payments/providers";
import { JsonLd } from "@/components/seo/json-ld";
import { defaultShareImage, publicMetadata } from "@/lib/site/public-metadata";
import { SITE_URL } from "@/lib/site-url";
import { agentRefPattern } from "@/lib/agents/model";
import { downPaymentQuote, paymentPeso, safetyDepositCopy } from "@/lib/payment-format";
import { DateUpdateForm, ListingAvailabilityCalendar, ListingDatesConflict } from "@/components/booking/DateUpdateForm";
import { BookingPickupStep } from "@/components/booking/BookingPickupStep";
import { AvailabilityRetry, DateCalendarSkeleton } from "@/components/customer/rental-date-picker";
import { SkeletonBlock } from "@/components/loading/PageSkeletons";
import { CANCELLATION_POLICY_VERSION } from "@/lib/policies/cancellation";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ListingCancellation } from "@/components/customer/listing-cancellation";
import { readCancellationSettings } from "@/lib/cancellation-settings";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { CarFront } from "lucide-react";
import { createClient, createPublicServerClient } from "@/lib/supabase/server";
import { carPhotoUrl } from "@/lib/car-photo";
import { addCalendarDays, overlapsAvailability } from "@/lib/cars/availability";
import { rentalDays } from "@/lib/cars/date-selection";
import { readAvailability } from "@/lib/cars/read-availability";
import { CarPhotoCarousel } from "@/components/customer/car-photo-carousel";
import { PublicFooter } from "@/components/public-footer";
import { getPublicPromoCar, lowestDailyRate, normalizePromoAgentRef, publicPromoDailyRate } from "@/lib/promo/data";

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  await connection();
  const [{ id }, { ref }] = await Promise.all([params, searchParams]);
  const car = await getPublicPromoCar(id);
  if (!car) return { title: "Vehicle rental in Bohol", robots: { index: false, follow: false } };
  const name = [car.brand, car.model, car.year].filter(Boolean).join(" ");
  const title = `${name} for rent in Bohol`;
  const agentRef = normalizePromoAgentRef(firstParam(ref));
  const price = await publicPromoDailyRate(car, agentRef);
  const description = `Rent a ${name} in Bohol${price === undefined ? "" : ` from ₱${price.toLocaleString("en-PH")} per day`}. See vehicle details and check availability for your trip with Kuyog Bohol.`;
  return publicMetadata(`/cars/${id}`, title, description, {
    sharePath: agentRef ? `/cars/${id}?ref=${agentRef}` : undefined,
    image: {
      ...defaultShareImage,
      url: `/cars/${id}/opengraph-image?v=3${agentRef ? `&ref=${agentRef}` : ""}`,
      alt: title,
    },
  });
}

export const instant = false;
type Props = { params: Promise<{id:string}>; searchParams: Promise<Record<string, string | string[] | undefined>> };

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function manilaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function firstParam(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }

export default function CarDetail(props: Props) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto max-w-6xl space-y-4 px-5 py-6">
    <SkeletonBlock className="aspect-[4/3] max-h-80 w-full"/>
    <SkeletonBlock className="h-9 w-3/4"/>
    <DateCalendarSkeleton/>
  </main>}><CarDetailContent {...props} /></Suspense>;
}

import { PublicReviews } from "@/components/reviews/PublicReviews";
import { RatingBadge } from "@/components/reviews/ReviewContent";
import { publicReviewPage } from "@/lib/reviews/public";

type CarRate = {
  mode: string; daily_rate: number; deposit_amount: number; included_hours: number | null;
  overtime_per_hour: number | null; notes: string | null; fuel_policy: string | null;
  mileage_limit: string | null; minimum_age: number | null; license_required: boolean;
  fuel_included: boolean; driver_meals_included: boolean; accommodation_included: boolean; coverage_area: string | null;
};
type Listing = {
  brand: string; model: string; year: number | null; car_type: string | null; vehicle_type: string;
  description: string | null; owner_id: string; rating_avg: number; rating_count: number;
  allows_self_drive: boolean; allows_with_driver: boolean; seats: number | null; engine_cc: number | null;
  helmets_included: number | null; transmission: string | null; fuel_type: string | null;
  car_rates: CarRate[]; car_photos: { path: string; sort_order: number }[];
};

async function CarDetailContent({ params, searchParams }: Props) {
  await connection();
  const { id } = await params;
  const query = await searchParams;
  const rawAgentRef = firstParam(query.ref);
  const requestedModeValue = firstParam(query.mode);
  const requestedMode = requestedModeValue === "driver" || requestedModeValue === "with_driver" ? "with_driver" : "self_drive";
  const rawStart = firstParam(query.from) ?? firstParam(query.start);
  const rawEnd = firstParam(query.to) ?? firstParam(query.end);
  const validDatePair = Boolean(rawStart && rawEnd && isIsoDate(rawStart) && isIsoDate(rawEnd) && rawStart >= manilaToday() && rawEnd > rawStart);
  const invalidSearchDates = Boolean(rawStart || rawEnd) && !validDatePair;
  const start = validDatePair ? rawStart : undefined;
  const end = validDatePair ? rawEnd : undefined;
  const pickup = firstParam(query.pickup)?.trim().slice(0, 80) || undefined;
  const bookingError = firstParam(query.bookingError);
  let db: SupabaseClient;
  let car: Listing | null;
  try {
    db = await createClient();
    const result = await createPublicServerClient().from("cars").select("*,car_photos(path,sort_order),car_rates(mode,daily_rate,included_hours,overtime_per_hour,deposit_amount,notes,fuel_policy,mileage_limit,minimum_age,license_required,fuel_included,driver_meals_included,accommodation_included,coverage_area)").eq("id", id).eq("is_active", true).maybeSingle<Listing>();
    car = result.data;
  } catch { notFound(); }
  if (!car) notFound();
  const pause = await db.rpc("bookings_are_paused");
  const bookingUnavailable = pause.error || typeof pause.data !== "boolean";
  const bookingsPaused = pause.data === true;
  const [reviewPage, acceptedProviders, distribution, reviewTags, reviewOwner] = await Promise.all([
    publicReviewPage(db, id, "newest"),
    db.rpc("get_owner_accepted_providers", { p_owner_id: car.owner_id }),
    db.from("public_review_distribution").select("rating,total").eq("car_id", id),
    db.from("public_review_tags").select("tag,total").eq("car_id", id).order("total", { ascending: false }),
    db.from("public_review_owners").select("business_name,rating_avg,rating_count").eq("car_id", id).maybeSingle(),
  ]);
  const paymentMethods = Array.isArray(acceptedProviders.data) ? acceptedProviders.data as { provider: PaymentProvider }[] : [];
  const reviewCount = Number(car.rating_count ?? 0);
  const reviewAverage = Number(car.rating_avg ?? 0);
  const mode = requestedMode === "with_driver" && car.allows_with_driver ? "with_driver" : requestedMode === "self_drive" && car.allows_self_drive ? "self_drive" : car.allows_with_driver ? "with_driver" : "self_drive";
  const modeUnavailable = mode !== requestedMode;

  const policy = await readCancellationSettings(car.owner_id);
  let customerVerification: { approved: boolean; hasDocuments: boolean } | null = null;
  let motorcycleLicenseAllowed = false;
  let signedIn = false;
  let accountRole: string | undefined;
  try {
    const { data: { user } } = await db.auth.getUser();
    if (user) {
      signedIn = true;
      const { data: profile } = await db.from("profiles").select("role,license_path,id_path,verification,license_classes").eq("id", user.id).maybeSingle();
      accountRole = profile?.role;
      if (profile?.role === "customer") {
        customerVerification = {
          approved: profile.verification === "approved",
          hasDocuments: Boolean(profile.license_path && profile.id_path),
        };
        motorcycleLicenseAllowed = (profile.license_classes ?? []).includes("motorcycle");
      }
    }
  } catch {
    // The booking action checks the verification state again before creating a booking.
  }

  const businessAccount = Boolean(accountRole && accountRole !== "customer");
  const bookingAccessUnknown = signedIn && !accountRole;

  const today = manilaToday();
  const windowEnd = addCalendarDays(today, 120);
  const through = end && end > windowEnd ? end : windowEnd;
  const periods = await readAvailability(db, id, today, through);
  const availabilityError = periods === null;
  const dateConflict = Boolean(start && end && periods && overlapsAvailability(start, end, periods));
  const rate = car.car_rates?.find(item => item.mode === mode);
  const agentRef = rawAgentRef && agentRefPattern.test(rawAgentRef) ? rawAgentRef.toLowerCase() : undefined;
  const quote = agentRef ? await db.rpc("agent_listing_quote", { p_ref: agentRef, p_car: id, p_mode: mode })
    .maybeSingle<{ agent_name: string; daily_rate: number }>() : null;
  if (quote?.error) throw new Error("Could not calculate this referral price.");
  const agent = quote?.data;
  const dailyRate = rate ? Number(agent?.daily_rate ?? rate.daily_rate) : undefined;
  const datePicker = { rate: dailyRate, agentRef: agent ? agentRef : undefined, path: `/cars/${id}`, from: start, to: end, mode: mode === "with_driver" ? "driver" : "self", pickup, today, through, periods };

  const days = start && end ? rentalDays(start, end) : 0;
  const carListQuery = new URLSearchParams();
  if (start) carListQuery.set("from", start);
  if (end) carListQuery.set("to", end);
  if (requestedModeValue) carListQuery.set("mode", mode === "with_driver" ? "driver" : "self");
  if (pickup) carListQuery.set("pickup", pickup);
  const carListHref = `/cars${carListQuery.size ? `?${carListQuery.toString()}` : ""}`;
  const total = days * (dailyRate ?? 0);
  const deposit = Number(rate?.deposit_amount ?? 0);
  const photos = [...(car.car_photos ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const photoUrls = photos.map((photo) => carPhotoUrl(photo.path)).filter((photo: string | null): photo is string => Boolean(photo));
  const vehicleName = [car.brand, car.model, car.year].filter(Boolean).join(" ");
  const listingUrl = `${SITE_URL}/cars/${id}`;
  const lowestRate = lowestDailyRate(car, car.car_rates ?? []);
  const specs = car.vehicle_type === "motorcycle"
    ? [car.seats && `${car.seats} passengers`, car.engine_cc && `${car.engine_cc} cc`, car.helmets_included && `${car.helmets_included} helmets`, car.transmission, car.fuel_type]
    : [car.seats && `${car.seats} seats`, car.transmission, car.car_type, car.fuel_type];

  const vehicleType = car.vehicle_type;

  async function book(formData: FormData) {
    "use server";
    const startDate = String(formData.get("start_date") ?? "");
    const endDate = String(formData.get("end_date") ?? "");
    const pickupTime = String(formData.get("pickup_time") ?? "").trim();
    const pickupLocation = String(formData.get("pickup_location") ?? "").trim();
    const itineraryNotes = String(formData.get("itinerary_notes") ?? "").trim();
    const detailUrl = `/cars/${id}?from=${encodeURIComponent(startDate)}&to=${encodeURIComponent(endDate)}&mode=${mode === "with_driver" ? "driver" : "self"}${pickup ? `&pickup=${encodeURIComponent(pickup)}` : ""}${agentRef ? `&ref=${agentRef}` : ""}`;
    if (!isIsoDate(startDate) || !isIsoDate(endDate) || startDate < manilaToday() || endDate <= startDate) {
      redirect(`${detailUrl}&bookingError=dates`);
    }
    if (formData.get("policy_accepted") !== "1" || formData.get("policy_version") !== CANCELLATION_POLICY_VERSION) {
      redirect(`${detailUrl}&bookingError=policy#booking-summary`);
    }
    if (mode === "with_driver" && (!pickupLocation || !pickupTime || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(pickupTime) || !itineraryNotes)) {
      redirect(`${detailUrl}&bookingError=details`);
    }

    const client = await createClient();
    const {data:{user}} = await client.auth.getUser();
    if (!user) redirect(`/login?next=${encodeURIComponent(detailUrl)}`);

    const { data: profile, error: profileError } = await client.from("profiles").select("role,license_path,id_path,verification,license_classes").eq("id", user.id).maybeSingle();
    if (profileError) redirect(`${detailUrl}&bookingError=retry`);
    if (profile && profile.role !== "customer") redirect(`${detailUrl}&bookingError=customer_account#booking-summary`);
    if (!profile || !profile.license_path || !profile.id_path) {
      redirect(`${detailUrl}&bookingError=documents`);
    }
    if (profile.verification !== "approved") redirect(`${detailUrl}&bookingError=verification`);
    if (mode === "self_drive" && vehicleType === "motorcycle" && !(profile.license_classes ?? []).includes("motorcycle")) redirect(`${detailUrl}&bookingError=license_class`);

    const availability = await readAvailability(client, id, startDate, endDate);
    if (!availability) redirect(`${detailUrl}&bookingError=availability#booking-summary`);
    if (availability.some(period => period.kind !== "blocked")) redirect(`${detailUrl}&bookingError=taken#booking-summary`);
    if (availability.length) redirect(`${detailUrl}&bookingError=unavailable#booking-summary`);

    // Send only booking choices. The database insert trigger fetches the saved rate
    // and calculates the authoritative total, deposit, commission, and owner earnings.
    let referral: { ref_owner_id?: string; ref_car_id?: string; ref_src?: string } = {};
    try {
      const rawReferral = (await cookies()).get("kb_ref")?.value;
      const saved = rawReferral ? JSON.parse(rawReferral) as { o?: string; c?: string; s?: string } : null;
      const allowedSources = ["post", "story", "poster", "sticker", "cover", "share"];
      if (saved?.o && saved.c && saved.s && allowedSources.includes(saved.s)) {
        const { data: referredCar } = await client.from("cars").select("id,owner_id").eq("id", saved.c).eq("owner_id", saved.o).maybeSingle();
        if (referredCar) referral = { ref_owner_id: referredCar.owner_id, ref_car_id: referredCar.id, ref_src: saved.s };
      }
    } catch {
      // A missing or invalid attribution cookie does not block a booking.
    }

    const admin = createAdminClient();
    if (!admin) redirect(`${detailUrl}&bookingError=retry#booking-summary`);
    const { data: createdBooking, error: bookingError } = await admin.rpc(agent && agentRef ? "create_agent_policy_accepted_booking" : "create_policy_accepted_booking", {
      ...(agent && agentRef ? { p_agent_ref: agentRef, p_expected_rate: dailyRate } : {}),
      p_car_id: id, p_customer_id: user.id, p_mode: mode, p_start: startDate, p_end: endDate,
      p_pickup_time: mode === "with_driver" ? pickupTime : null,
      p_pickup_location: pickupLocation || null, p_itinerary: itineraryNotes || null,
      p_version: CANCELLATION_POLICY_VERSION, p_ref_owner_id: referral.ref_owner_id ?? null,
      p_ref_car_id: referral.ref_car_id ?? null, p_ref_src: referral.ref_src ?? null,
    });
    if (bookingError || !createdBooking) {
      const message = bookingError?.message ?? "";
      const conflict = bookingError?.code === "23P01" || /blocked|overlap/i.test(message);
      const listingUnavailable = /car is unavailable for bookings/i.test(message);
      const error = message.includes("AGENT_QUOTE_CHANGED") ? "agent_quote" : message.includes("AGENT_SELF_BOOKING") ? "agent_self" : message.includes("BOOKINGS_PAUSED") ? "paused" : message.includes("CUSTOMER_VERIFICATION_REQUIRED") ? "verification" : message.includes("BOOKING_POLICY_REQUIRED") ? "policy" : message.includes("CUSTOMER_ARCHIVED") ? "customer_archived" : conflict ? "taken" : listingUnavailable ? "listing" : message.includes("LICENSE_CLASS_REQUIRED") ? "license_class" : bookingError?.code === "42501" ? "documents" : "retry";
      redirect(`${detailUrl}&bookingError=${error}#booking-summary`);
    }
    redirect(`/account/bookings/${createdBooking}/pay`);
  }

  const { dueNow: reservation, balanceAtPickup, percent } = downPaymentQuote(total, policy.depositRate);
  const withDriver = mode === "with_driver";
  const hasSafetyDeposit = !withDriver && deposit > 0;
  const disabled = Boolean(availabilityError || dateConflict || !rate || !start || !end || bookingsPaused || bookingUnavailable || businessAccount || bookingAccessUnknown ||
    (customerVerification !== null && (!customerVerification.approved || !customerVerification.hasDocuments)) ||
    (!withDriver && car.vehicle_type === "motorcycle" && customerVerification !== null && !motorcycleLicenseAllowed));
  const bookingQuery = new URLSearchParams();
  if (start && end) { bookingQuery.set("from", start); bookingQuery.set("to", end); }
  bookingQuery.set("mode", datePicker.mode);
  if (pickup) bookingQuery.set("pickup", pickup);
  if (agent && agentRef) bookingQuery.set("ref", agentRef);
  const bookingHref = `${datePicker.path}?${bookingQuery}`;
  const pickupHref = `${bookingHref}&step=pickup`;
  const reserveLabel = businessAccount ? "Customer booking only" : !start || !end ? "Choose dates" : withDriver ? "Request" : "Reserve";
  const reserveClass = "inline-flex min-h-[52px] items-center justify-center rounded-full bg-[#0A47B1] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1] disabled:bg-[#EAF4FF] disabled:text-[#5B6F89]";
  const priceSummary = days > 0 && rate ? <div className="min-w-0">
    <p className="font-heading text-lg font-bold tabular-nums">{paymentPeso(total)}</p>
    <p className="text-[13px] text-[#5B6F89]">Down payment · {paymentPeso(reservation)}</p>
  </div> : null;
  function reserveButton(className: string) {
    return disabled ? <button type="button" disabled className={`${reserveClass} ${className}`}>{reserveLabel}</button>
      : <Link href={pickupHref} prefetch={false} className={`${reserveClass} ${className}`}>{reserveLabel}</Link>;
  }
  if (query.step === "pickup" && !disabled && start && end) return <BookingPickupStep
    key={bookingHref} action={book} from={start} to={end} back={`${bookingHref}#booking-summary`} pickup={pickup}
    withDriver={withDriver} total={total} reservation={reservation} policy={policy}/>;

  return <><JsonLd data={{
    "@context": "https://schema.org",
    "@type": "Product",
    name: vehicleName,
    description: car.description?.trim() || `${vehicleName} for rent in Bohol.`,
    image: photoUrls.length ? photoUrls : undefined,
    brand: { "@type": "Brand", name: car.brand },
    url: listingUrl,
    offers: lowestRate === undefined ? undefined : {
      "@type": "Offer",
      price: lowestRate,
      priceCurrency: "PHP",
      availability: "https://schema.org/InStock",
      url: listingUrl,
    },
  }} /><main className="theme-public min-h-screen bg-white px-5 py-8 text-[#0F2342] sm:px-8 md:py-12 max-md:bg-[#F3F9FF] max-md:pt-2 max-md:font-body"><div className="mx-auto max-w-6xl max-md:flex max-md:flex-col max-md:gap-4">
    <Link data-page-parent href={carListHref} className="text-sm font-semibold text-[#0B63CE] max-md:order-first max-md:-mb-2 max-md:flex max-md:min-h-11 max-md:items-center max-md:text-[#0A3D91]">← All vehicles</Link>
    <div className="mt-4 flex flex-wrap items-end justify-between gap-3 max-md:order-2 max-md:mt-0">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold max-md:font-heading max-md:text-[28px] max-md:leading-tight max-md:font-bold md:text-4xl">{car.brand} {car.model}<span className="max-md:sr-only"> for rent in Bohol</span></h1>
        {agent && <p className="mt-2 inline-block rounded-full bg-[#EAF4FF] px-3 py-1 text-[13px] font-semibold text-[#0A3D91]">Booked through {agent.agent_name}</p>}
        <p className="mt-2 text-[13px] text-[#5B6F89]">{[car.year, ...specs].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
    <div className="mt-6 grid items-start gap-7 max-md:contents lg:grid-cols-[1.45fr_0.85fr]">
      <div className="min-w-0 space-y-6 max-md:contents max-md:space-y-0 max-md:[&>*]:order-6">
        <div className="relative aspect-[16/9] overflow-hidden max-md:order-1! rounded-2xl bg-[#EAF4FF] max-md:aspect-[4/3] max-md:rounded-[22px]">{photoUrls.length ? <CarPhotoCarousel photos={photoUrls} alt={`${vehicleName} for rent in Bohol`} priority/> : <div className="car-photo-placeholder flex h-full items-center justify-center text-[#0B63CE]"><CarFront size={60} strokeWidth={1.2}/></div>}</div>

        <section className="hidden rounded-2xl border border-[#D6E6F7] bg-white p-5 md:block">
          <h2 className="mb-3 font-semibold">Availability</h2>
          <ListingAvailabilityCalendar {...datePicker}/>
        </section>

        <details className="rounded-2xl border border-[#D6E6F7] bg-white px-4 max-md:order-5!">
          <summary className="min-h-11 cursor-pointer py-3 font-heading font-semibold focus-visible:outline-2 focus-visible:outline-[#0A47B1]">Rental terms</summary>
          <div className="space-y-3 pb-4 text-sm text-[#5B6F89]">
            <ListingCancellation start={start} {...policy} reservation={reservation} withDriver={withDriver}/>
            {rate && <>
              <p>{rate.license_required ? "A valid driver’s license is required." : "A driver’s license is not required."}</p>
              {!withDriver && <>
                {rate.minimum_age && <p>Minimum driver age: {rate.minimum_age}.</p>}
                {rate.fuel_policy && <p>Fuel: {rate.fuel_policy}.</p>}
                {rate.mileage_limit && <p>Mileage: {rate.mileage_limit}.</p>}
              </>}
              {withDriver && <>
                {rate.included_hours && <p>{rate.included_hours} hours included{rate.overtime_per_hour ? ` · ${paymentPeso(Number(rate.overtime_per_hour))} per extra hour` : ""}.</p>}
                <p>Fuel {rate.fuel_included ? "included" : "not included"} · driver meals {rate.driver_meals_included ? "included" : "not included"} · accommodation {rate.accommodation_included ? "included" : "not included"}.</p>
                {rate.coverage_area && <p>Coverage area: {rate.coverage_area}.</p>}
              </>}
              {rate.notes && <p>{rate.notes}</p>}
            </>}
            {paymentMethods.length > 0 && <p>Accepted payments · {paymentMethods.map(({ provider }) => paymentProviders[provider].label).join(", ")}</p>}
          </div>
        </details>
        {car.description && <section className="rounded-2xl border border-blue-100 p-5">
          <h2 className="font-semibold">About this vehicle</h2><p className="mt-2 whitespace-pre-wrap break-words text-sm">{car.description}</p>
        </section>}
        {reviewOwner.data && <section className="rounded-2xl border border-blue-100 p-5">
          <h2 className="font-semibold">Rental owner</h2><p className="mt-2 break-words">{reviewOwner.data.business_name}</p>
          <RatingBadge average={Number(reviewOwner.data.rating_avg)} count={Number(reviewOwner.data.rating_count)}/>
        </section>}
        <PublicReviews key={id + ":" + reviewCount + ":" + reviewAverage} carId={id} count={reviewCount} average={reviewAverage}
          owner={reviewOwner.data?.business_name ?? "the rental owner"} canReport={signedIn}
          distribution={distribution.data ?? []} tags={reviewTags.data ?? []} initial={reviewPage}/>
      </div>

      <aside id="booking-summary" className="h-fit scroll-mt-24 rounded-2xl border border-[#D6E6F7] bg-white p-5 shadow-[0_14px_38px_-28px_rgba(10,61,145,.5)] max-md:order-4 max-md:min-w-0 max-md:rounded-[22px] max-md:shadow-sm lg:sticky lg:top-24">
        {car.allows_self_drive && car.allows_with_driver && <nav aria-label="Rental mode" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-[#EAF4FF] p-1">
          {([["self", "Self-drive"], ["driver", "With driver"]] as const).map(([value, label]) => {
            const params = new URLSearchParams(bookingQuery);
            params.set("mode", value);
            const active = value === datePicker.mode;
            return <Link key={value} href={`${datePicker.path}?${params}`} aria-current={active ? "true" : undefined} scroll={false}
              className={`flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#0A47B1] ${active ? "bg-white text-[#0A47B1] shadow-sm" : "text-[#5B6F89]"}`}>{label}</Link>;
          })}
        </nav>}
        {modeUnavailable && requestedMode === "with_driver" && <p className="mb-3 text-sm text-[#5B6F89]">This car is available self-drive only.</p>}
        <h2 className="mb-3 font-heading text-lg font-bold">Your dates</h2>
        <DateUpdateForm {...datePicker} invalid={invalidSearchDates}/>
        {rate && (days > 0 || hasSafetyDeposit || agent) && <div className="mt-3 border-t border-[#E3EEF9] pt-3 text-sm">
          <dl className="space-y-2">
            {days > 0 && <>
              <div className="flex justify-between gap-3"><dt>{days} {days === 1 ? "day" : "days"} × {paymentPeso(dailyRate ?? 0)}</dt><dd>{paymentPeso(total)}</dd></div>
              <div className="flex justify-between gap-3 font-semibold"><dt>Down payment ({Number(percent.toFixed(2))}%) · pay now</dt><dd>{paymentPeso(reservation)}</dd></div>
              <div className="flex justify-between gap-3 text-[#5B6F89]"><dt>Balance at pickup</dt><dd>{paymentPeso(balanceAtPickup)}</dd></div>
            </>}
            {days === 0 && agent && <div className="flex justify-between gap-3 font-semibold"><dt>Rental per day</dt><dd>{paymentPeso(dailyRate ?? 0)}</dd></div>}
            {hasSafetyDeposit && <div className="flex justify-between gap-3 font-semibold"><dt>Safety deposit · pay owner at pickup</dt><dd>{paymentPeso(deposit)}</dd></div>}
          </dl>
          {hasSafetyDeposit && <p className="mt-2 text-[13px] text-[#5B6F89]">{safetyDepositCopy}</p>}
        </div>}
        {!rate && <p role="status" className="mt-3 text-sm text-[#5B6F89]">This mode is not available for this car.</p>}
        {(availabilityError || bookingError === "availability") && <div className="mt-3"><AvailabilityRetry/></div>}
        {dateConflict && <div className="mt-3"><ListingDatesConflict {...datePicker}/></div>}
        {bookingError === "unavailable" && !dateConflict && <p role="alert" className="mt-3 rounded-xl bg-[#FDE8E8] p-3 text-sm text-[#A12A2A]">Choose different dates and try again.</p>}
        {car.vehicle_type === "motorcycle" && <div className="mt-5 rounded-xl bg-[#f5f8ff] p-4 text-[13px] leading-5 text-[#51657F]"><p className="font-semibold text-[#0F2342]">Before you ride</p><p className="mt-1">Use a verified motorcycle license class, wear a helmet, and follow the fuel and damage rules. Maximum two riders.</p></div>}
        {businessAccount && <div role="status" className="mt-5 rounded-xl bg-[#EAF4FF] p-3.5 text-[13px] leading-5 text-[#0F2342]">
          <p className="font-semibold">{accountRole === "owner" ? "Viewing as an owner" : "Viewing as an administrator"}</p>
          <p className="mt-1">Bookings are available through customer accounts.</p>
        </div>}
        {bookingAccessUnknown && <p role="status" className="mt-4 rounded-xl bg-[#fffaf0] p-3 text-sm text-[#76551b]">We couldn’t check your booking access. Refresh and try again.</p>}
        {customerVerification && (!customerVerification.approved || !customerVerification.hasDocuments) && <div role="status" className="mt-5 rounded-xl border border-[#f0dfb9] bg-[#fffaf0] p-3.5 text-[13px] leading-5 text-[#76551b]"><p className="font-semibold">Account verification required before booking</p><p className="mt-1">{customerVerification.hasDocuments ? "Your ID and driver’s license are uploaded. Please wait for your account to be verified before booking." : "Upload your government ID and driver’s license, then wait for your account to be verified before booking."} <Link href="/account/profile?section=documents" className="font-semibold underline">View account verification</Link></p></div>}
        {car.vehicle_type === "motorcycle" && customerVerification !== null && !motorcycleLicenseAllowed && <div role="status" className="mt-5 rounded-xl border border-[#f0dfb9] bg-[#fffaf0] p-3.5 text-[13px] leading-5 text-[#76551b]"><p className="font-semibold">Your license is not yet verified for motorcycles.</p><p className="mt-1">Update your documents and we will review it. <Link href="/account/profile?section=documents" className="font-semibold underline">Update documents</Link></p></div>}
        {(bookingsPaused || bookingUnavailable || bookingError === "paused") && <p role="status" className="mt-4 rounded-xl bg-[#fffaf0] p-3 text-sm text-[#76551b]">{bookingsPaused || bookingError === "paused" ? "Bookings are temporarily paused" : "Booking requests are temporarily unavailable. Try again shortly."}</p>}
        {bookingError && !(businessAccount && ["customer_account", "documents", "verification", "license_class"].includes(bookingError)) && !["paused", "availability", "unavailable"].includes(bookingError) && !(bookingError === "taken" && dateConflict) && <div role="alert" className="mt-3 rounded-xl bg-[#fff5f3] p-3 text-[13px] leading-5 text-[#9a3c30]">{bookingError === "agent_quote" ? "The price changed. Review the updated total before booking." : bookingError === "agent_self" ? "You can’t book through your own agent link. Open the listing directly to book at the owner’s rate." : bookingError === "customer_archived" ? "Your account cannot make new bookings right now. Contact us for help." : bookingError === "policy" ? "Please accept the cancellation policy to continue." : bookingError === "details" ? "Add a pickup location, pickup time, and itinerary notes to continue." : bookingError === "dates" ? "Choose valid rental dates starting today or later." : bookingError === "customer_account" ? "Bookings are available through customer accounts." : bookingError === "documents" ? <>Bookings require your government ID and driver’s license. <Link href="/account/profile?section=documents" className="font-semibold underline">Upload your documents</Link>.</> : bookingError === "license_class" ? <>Your license is not yet verified for motorcycles. <Link href="/account/profile" className="font-semibold underline">Update your documents</Link>.</> : bookingError === "verification" ? <>Your documents are on file, but your account must be verified before booking. <Link href="/account/profile?section=documents" className="font-semibold underline">Check verification status</Link>.</> : bookingError === "taken" ? "Someone just booked these dates. Please choose other dates." : bookingError === "listing" ? "This listing isn’t accepting bookings right now. Please choose another car or contact the owner." : "We couldn’t verify availability right now. Please try again."}</div>}
        <div className="mt-4 hidden items-center gap-3 md:flex">{priceSummary}{reserveButton(priceSummary ? "ml-auto" : "w-full")}</div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E3EEF9] bg-white pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] md:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-5">{priceSummary}{reserveButton(priceSummary ? "ml-auto min-w-32" : "w-full")}</div>
      </div>
    </div>
  </div></main><div className="max-md:pb-[calc(5.5rem+env(safe-area-inset-bottom))]"><PublicFooter/></div></>;
}
