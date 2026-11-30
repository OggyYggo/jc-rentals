"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { InlineRentalCalendar, RentalDatePicker, DatesConflict } from "@/components/customer/rental-date-picker";
import { rentalDateConflict, type RentalDates } from "@/lib/cars/date-selection";
import type { AvailabilityPeriod } from "@/lib/cars/availability";

type Props = RentalDates & {
  path: string; mode: string; pickup?: string; agentRef?: string; today: string;
  through: string; periods: AvailabilityPeriod[] | null; rate?: number;
};

function useDateNavigation({ path, from, to, mode, pickup, agentRef }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const key = `booking-summary:${path}`;

  useEffect(() => {
    if (pending) return;
    try {
      if (sessionStorage.getItem(key) !== window.location.search) return;
      sessionStorage.removeItem(key);
      document.getElementById("booking-summary")?.scrollIntoView({ block: "start" });
    } catch {}
  }, [key, from, to, mode, pickup, agentRef, pending]);

  function updateDates({ from, to }: RentalDates) {
    if (pending) return;
    const params = new URLSearchParams();
    if (from && to) { params.set("from", from); params.set("to", to); }
    params.set("mode", mode);
    if (pickup) params.set("pickup", pickup);
    if (agentRef) params.set("ref", agentRef);
    if (window.location.search === `?${params}`) {
      document.getElementById("booking-summary")?.scrollIntoView({ block: "start" });
      return;
    }
    try { sessionStorage.setItem(key, `?${params}`); } catch {}
    startTransition(() => router.replace(`${path}?${params}`, { scroll: false }));
  }
  return { pending, updateDates };
}

export function ListingAvailabilityCalendar(props: Props) {
  const { pending, updateDates } = useDateNavigation(props);
  return <div className="overflow-x-auto p-1">
    <InlineRentalCalendar key={`${props.from}-${props.to}`} {...props} dates={props} busy={pending} onApply={updateDates}/>
  </div>;
}

export function DateUpdateForm(props: Props & { invalid: boolean }) {
  const { pending, updateDates } = useDateNavigation(props);
  return <div aria-busy={pending}>
    <RentalDatePicker {...props} dates={props} edit pending={pending} onApply={updateDates}/>
    {pending && <p role="status" className="mt-2 text-[13px] text-[#5B6F89]">Updating dates…</p>}
  </div>;
}

export function ListingDatesConflict(props: Props) {
  const { pending, updateDates } = useDateNavigation(props);
  const conflict = props.periods && props.from && props.to && rentalDateConflict(props, props.through, props.periods);
  return conflict ? <div aria-busy={pending}><DatesConflict conflict={conflict} onNext={updateDates}/></div> : null;
}
