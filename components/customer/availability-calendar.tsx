"use client";

import { useSyncExternalStore } from "react";
import type { Modifiers } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { calendarDayKey, localCalendarDate, overlapsAvailability, type AvailabilityPeriod } from "@/lib/cars/availability";
import type { DateField, RentalDates } from "@/lib/cars/date-selection";

function subscribe(callback: () => void) {
  const media = window.matchMedia("(min-width: 48rem)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function useDesktopCalendar() {
  return useSyncExternalStore(subscribe, () => window.matchMedia("(min-width: 48rem)").matches, () => false);
}

const fullDate = new Intl.DateTimeFormat("en-PH", { dateStyle: "full" });
export const availabilityErrorMessage = "We could not load availability. Please refresh.";

export function AvailabilityCalendar({ today, through, periods, dates, field, months, month, onMonth, onDay }: {
  today: string; through: string; periods: AvailabilityPeriod[]; dates: RentalDates; field: DateField;
  months: number; month: Date; onMonth: (date: Date) => void; onDay: (day: string) => void;
}) {
  const firstDay = localCalendarDate(today);
  const lastDay = localCalendarDate(through);
  const taken = (date: Date) => {
    const day = calendarDayKey(date);
    return day >= today && overlapsAvailability(day, day, periods);
  };
  const unavailableReturn = (date: Date) => {
    if (field !== "to" || !dates.from) return false;
    const day = calendarDayKey(date);
    return day !== dates.from && (day < dates.from || overlapsAvailability(dates.from, day, periods));
  };
  const labelDay = (date: Date, state?: Modifiers) => {
    const label = state?.taken ? "Taken" : state?.past ? "Past" : state?.rental_start ? "Pickup"
      : state?.rental_end ? "Return" : state?.range_middle ? "In your dates" : state?.disabled ? "Unavailable" : "";
    return [fullDate.format(date), label].filter(Boolean).join(", ");
  };
  const selectedFrom = dates.from && !overlapsAvailability(dates.from, dates.from, periods) ? localCalendarDate(dates.from) : undefined;
  const selectedTo = dates.from && dates.to && !overlapsAvailability(dates.from, dates.to, periods) ? localCalendarDate(dates.to) : undefined;

  return <>
    <Calendar mode="range" selected={selectedFrom ? { from: selectedFrom, to: selectedTo } : undefined}
      onSelect={(_, date) => onDay(calendarDayKey(date))}
      startMonth={firstDay} endMonth={lastDay} month={month} onMonthChange={onMonth}
      today={firstDay} numberOfMonths={months} showOutsideDays={false} weekStartsOn={0}
      disabled={[{ before: firstDay }, { after: lastDay }, taken, unavailableReturn, date => field === "from" && calendarDayKey(date) === through]}
      modifiers={{ taken, past: { before: firstDay }, rental_start: date => Boolean(selectedFrom && calendarDayKey(date) === dates.from),
        rental_end: date => Boolean(selectedTo && calendarDayKey(date) === dates.to) }}
      modifiersClassNames={{ taken: "rental-day-taken", past: "rental-day-past", rental_start: "rental-day-start", rental_end: "rental-day-end" }}
      classNames={{
        root: "w-fit max-w-full",
        month: "flex flex-col gap-1",
        week: "flex w-full",
        weekday: "flex-1 pt-1 text-center text-[13px] font-medium text-[#5B6F89]",
        today: "rdp-today",
        disabled: "rdp-disabled",
        range_start: "rdp-range_start",
        range_middle: "rdp-range_middle bg-[#EAF4FF]",
        range_end: "rdp-range_end",
      }}
      labels={{ labelDayButton: labelDay, labelGridcell: labelDay }}
      className="rental-calendar mx-auto bg-transparent p-0 [--cell-size:44px]" />
    <ul aria-label="Calendar legend" className="mt-3 flex justify-center gap-5 text-[13px] text-[#5B6F89]">
      <li className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-[#0A47B1]"/>Your dates</li>
      <li className="flex items-center gap-2"><span aria-hidden className="text-sm line-through">12</span>Taken</li>
    </ul>
  </>;
}
