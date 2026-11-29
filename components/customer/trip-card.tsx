import Link from "next/link";
import { CarFront, ChevronRight } from "lucide-react";
import { BookingStatusChip } from "./booking-progress";
import { carPhotoUrl } from "@/lib/car-photo";

export const dashboardCard = "rounded-2xl border border-[#E3EEF9] bg-white";
export const dashboardFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]";
export const dashboardAction = `inline-flex min-h-11 items-center justify-center rounded-full bg-[#0A47B1] px-4 text-sm font-semibold text-white ${dashboardFocus}`;
export const pastTripStatuses = ["returned", "completed", "cancelled", "rejected", "expired"];

type TripCar = { brand: string; model: string; car_photos?: { path: string; thumb_path: string | null; sort_order: number }[] };
type Trip = { id: string; status: string; reference: string; start_date: string; end_date: string; car: TripCar | null };

export function tripName(car: TripCar | null) {
  return car ? `${car.brand} ${car.model}` : "Rental vehicle";
}

export function tripDate(date: string) {
  return new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" })
    .format(new Date(`${date}T00:00:00+08:00`));
}

export function TripThumbnail({ car }: { car: TripCar | null }) {
  const photo = car?.car_photos?.slice().sort((a, b) => a.sort_order - b.sort_order)[0];
  const src = carPhotoUrl(photo?.thumb_path || photo?.path);
  return <span aria-hidden className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#EAF4FF] text-[#0A3D91]">
    {/* eslint-disable-next-line @next/next/no-img-element -- Existing public rental photo URLs can use several hosts. */}
    {src ? <img alt="" src={src} loading="lazy" className="size-full object-cover"/> : <CarFront size={24}/>}
  </span>;
}

export function TripCard({ trip, pay, rate }: { trip: Trip; pay?: boolean; rate?: boolean }) {
  const href = `/account/bookings/${trip.id}`;
  return <article id={`trip-${trip.id}`} className={`${dashboardCard} flex items-center gap-1 p-2.5`}>
    <Link href={rate ? `${href}?review=1` : href} className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg ${dashboardFocus}`}>
      <TripThumbnail car={trip.car}/>
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="break-words font-heading text-sm font-bold">{tripName(trip.car)}</h3>
        <p className="text-[13px] text-[#5B6F89]">{tripDate(trip.start_date)} – {tripDate(trip.end_date)}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <BookingStatusChip status={trip.status} mobile/>
          <span className="break-all text-[13px] text-[#5B6F89]">{trip.reference}</span>
        </div>
      </div>
      {!pay && <ChevronRight size={17} aria-hidden className="shrink-0 text-[#5B6F89]"/>}
    </Link>
    {pay && <Link href={`${href}/pay`} className={`inline-flex min-h-11 shrink-0 items-center rounded-full bg-[#FFF2D6] px-2.5 text-[13px] font-semibold text-[#8A5A00] ${dashboardFocus}`}>Pay now</Link>}
  </article>;
}
