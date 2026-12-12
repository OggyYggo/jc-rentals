import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CarTile } from "@/components/customer/car-tile";
import { JsonLd } from "@/components/seo/json-ld";
import { PageProfileCard } from "@/components/page-profile";
import { PageShare } from "@/components/page-share";
import { RatingBadge, ReviewContent } from "@/components/reviews/ReviewContent";
import { createPublicServerClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/site-url";
import { pageCopy } from "@/lib/public-page";
import { dailyRateFor } from "@/lib/pricing";
import { normalizePromoAgentRef } from "@/lib/promo/data";
import { parseCarSearch } from "@/lib/cars/searchParams";
import { rentalDays } from "@/lib/cars/date-selection";
import { unavailableCars } from "@/lib/cars/unavailable";
import { Dates } from "./dates";
import { readPage } from "./data";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/o/[slug]">): Promise<Metadata> {
  await connection();
  const page = await readPage((await params).slug);
  if (!page) return { robots: { index: false, follow: false } };
  const title = page.business_name + " | Car and motorcycle rental in Bohol";
  const description =
    page.tagline ||
    page.about?.slice(0, 150) ||
    "Rent cars and motorcycles from " + page.business_name + " in Bohol.";
  const url = SITE_URL + "/o/" + page.slug;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title, description, url, type: "website" },
  };
}

const panel = "space-y-3 rounded-2xl border border-[#D6E6F7] bg-white p-4";
const heading = "text-lg font-bold";
const action = "inline-flex min-h-11 items-center rounded-full bg-[#0A47B1] px-4 font-semibold text-white";

export default async function OwnerListing({ params, searchParams }: PageProps<"/o/[slug]">) {
  await connection();
  const page = await readPage((await params).slug);
  if (!page) notFound();
  const query = await searchParams;
  const {
    search: { from, to, vehicle },
    invalidDates,
  } = parseCarSearch(query);
  const ref = typeof query.ref === "string" && /^[a-z0-9_-]{1,80}$/i.test(query.ref) ? query.ref : undefined;
  const agent = normalizePromoAgentRef(ref);
  const base = "/o/" + page.slug;
  const paramsFor = (kind?: string, dates = true) => {
    const q = new URLSearchParams();
    if (ref) q.set("ref", ref);
    if (kind) q.set("vehicle", kind);
    if (dates && from && to) {
      q.set("from", from);
      q.set("to", to);
    }
    return q.size ? "?" + q : "";
  };
  const url = SITE_URL + base;
  const shareUrl = url + paramsFor(undefined, false);
  const db = createPublicServerClient();
  const [inventory, quotes] = await Promise.all([
    db
      .from("cars")
      .select(
        "id,brand,model,year,seats,transmission,car_type,vehicle_type,engine_cc,helmets_included,rating_avg,rating_count,allows_self_drive,allows_with_driver,car_photos(path,thumb_path,sort_order),car_rates(mode,daily_rate,car_rate_tiers(min_days,daily_rate))",
      )
      .eq("is_active", true)
      .eq("owner_id", page.owner_id)
      .order("created_at", { ascending: false }),
    agent ? db.rpc("page_agent_rates", { p_slug: page.slug, p_ref: agent }) : null,
  ]);
  if (inventory.error || quotes?.error) throw inventory.error ?? quotes?.error;
  const all = inventory.data;
  const cars = all.filter((c) => !vehicle || c.vehicle_type === vehicle);
  const days = from && to ? rentalDays(from, to) : 0;
  const busy =
    from && to && cars.length
      ? await unavailableCars(
          db,
          cars.map((c) => c.id),
          from,
          to,
        )
      : new Set();
  const filters = [
    ["", "All"],
    ["car", "Cars"],
    ["motorcycle", "Motorcycles"],
  ];
  const rates = new Map<string, number>(
    (quotes?.data ?? []).map((q: { car_id: string; mode: string; daily_rate: number }) => [
      q.car_id + q.mode,
      Number(q.daily_rate),
    ]),
  );
  function grid(booked: boolean) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {cars
          .filter((c) => busy.has(c.id) === booked)
          .map((car) => {
            const modes = car.car_rates.filter((r) =>
              r.mode === "self_drive" ? car.allows_self_drive : car.allows_with_driver,
            );
            const prices = modes
              .map((r) => ({
                mode: r.mode,
                rate:
                  rates.get(car.id + r.mode) ??
                  dailyRateFor(
                    Number(r.daily_rate),
                    r.car_rate_tiers.map((t) => ({ minDays: t.min_days, dailyRate: Number(t.daily_rate) })),
                    days,
                  ).rate,
              }))
              .sort((a, b) => a.rate - b.rate);
            const first = Math.min(
              ...modes
                .filter((r) => !rates.has(car.id + r.mode))
                .flatMap((r) => r.car_rate_tiers.map((t) => t.min_days)),
            );
            const cheapest = prices[0];
            return (
              <CarTile
                key={car.id}
                car={car}
                booked={booked}
                available={!booked && !!days}
                agentRef={ref}
                listingPrice={cheapest?.rate ?? null}
                searchParams={{ from, to, mode: cheapest?.mode === "with_driver" ? "driver" : "self" }}
                extra={
                  <div className="mb-3 space-y-1 font-semibold text-[#12703A]">
                    {Number.isFinite(first) && (
                      <span className="inline-block rounded-full bg-[#E3F7EA] px-3 py-1 text-[13px]">
                        Discounts for {first}+ days
                      </span>
                    )}
                    {booked ? (
                      <p className="rounded-xl bg-[#FFF2D6] p-2 text-[#8A5A00]">Booked on these dates</p>
                    ) : (
                      <>
                        {days > 0 && cheapest && (
                          <p>
                            {days} {days === 1 ? "day" : "days"}: ₱
                            {(days * cheapest.rate).toLocaleString("en-PH")}
                          </p>
                        )}
                        {prices.length > 1 &&
                          prices.map((p) => (
                            <p key={p.mode} className="text-[13px] text-[#51657F]">
                              {p.mode === "self_drive" ? "Self-drive" : "With driver"} · ₱
                              {p.rate.toLocaleString("en-PH")}/day
                            </p>
                          ))}
                        <p className="text-[#0A47B1]">View vehicle</p>
                      </>
                    )}
                  </div>
                }
              />
            );
          })}
      </div>
    );
  }
  return (
    <main className="theme-public min-h-screen bg-[#F3F9FF] px-4 pt-5 pb-16 text-sm leading-6 text-[#0F2342]">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AutoRental",
          name: page.business_name,
          url,
          areaServed: page.pickup_areas.length ? page.pickup_areas : "Bohol",
          ...(page.rating_count >= 3 && page.rating_avg
            ? {
                aggregateRating: {
                  "@type": "AggregateRating",
                  ratingValue: page.rating_avg,
                  reviewCount: page.rating_count,
                },
              }
            : {}),
        }}
      />
      <div className="mx-auto grid max-w-[720px] items-start gap-5 lg:max-w-[1200px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-auto">
          <PageProfileCard page={page}>
            <PageShare compact url={shareUrl} />
          </PageProfileCard>
          <div className={panel}>
            <p className="text-[#51657F]">
              On Kuyog Bohol since{" "}
              {new Date(page.joined).toLocaleDateString("en-PH", {
                month: "long",
                year: "numeric",
                timeZone: "Asia/Manila",
              })}
            </p>
            {page.plan && <span>{page.plan} plan</span>}
            <div className="flex flex-wrap justify-between gap-2 font-semibold">
              <span>{all.length} vehicles</span>
              {page.trips && <span>{page.trips} trips done</span>}
              {page.rating_count >= 3 ? (
                <RatingBadge average={page.rating_avg ?? undefined} count={page.rating_count} />
              ) : (
                <span>New</span>
              )}
            </div>
          </div>
        </aside>
        <div className="min-w-0 space-y-5">
          <section
            id="dates"
            className={
              panel +
              " sticky top-[calc(73px+env(safe-area-inset-top))] lg:top-[calc(89px+env(safe-area-inset-top))] z-20 max-h-[calc(100dvh-6rem)] scroll-mt-24 shadow-sm"
            }
          >
            <h2 className={heading}>Check available dates</h2>
            <Dates dates={{ from, to }} />
            {invalidDates && <p>Choose a valid pickup and return date.</p>}
          </section>
          <nav aria-label="Vehicle type" className="flex gap-2 overflow-x-auto py-1">
            {filters.map(([kind, label]) => (
              <Link
                scroll={false}
                key={label}
                href={base + paramsFor(kind)}
                aria-current={(vehicle ?? "") === kind ? "page" : undefined}
                className={
                  action +
                  " shrink-0 aria-[current=page]:bg-[#0A47B1] aria-[current=page]:text-white [&:not([aria-current])]:bg-white [&:not([aria-current])]:text-[#0A47B1] ring-1 ring-inset ring-blue-100"
                }
              >
                {label} ({all.filter((c) => !kind || c.vehicle_type === kind).length})
              </Link>
            ))}
          </nav>
          {cars.length === busy.size ? (
            <section className={panel}>
              <h2 className={heading}>
                {days ? "No vehicles free on these dates" : "No vehicles available"}
              </h2>
              {!!days && (
                <Link className={action} href={base + paramsFor(vehicle, false) + "#dates"}>
                  Try other dates
                </Link>
              )}
              <Link
                className="flex min-h-11 items-center text-[#0A47B1] underline"
                href={"/cars" + paramsFor(vehicle)}
              >
                See all vehicles on Kuyog Bohol
              </Link>
            </section>
          ) : (
            grid(false)
          )}
          {!!busy.size && (
            <>
              <h2 className={heading}>Not available on these dates</h2>
              {grid(true)}
            </>
          )}
          {!!page.reviews.length && (
            <section className={panel}>
              <h2 className={heading}>Recent reviews</h2>
              {page.reviews.map((r) => (
                <article key={r.id} className="border-t border-blue-100 pt-3">
                  <ReviewContent review={r} owner={page.business_name} />
                </article>
              ))}
            </section>
          )}
          <p className="rounded-2xl bg-[#EAF4FF] p-5 text-[#0A3D91]">{pageCopy.en.trust}</p>
          <section className={panel}>
            <h2 className={heading}>Share this page</h2>
            <PageShare url={shareUrl} />
          </section>
        </div>
      </div>
    </main>
  );
}
