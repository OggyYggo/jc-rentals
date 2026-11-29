import { addCalendarDays, nextFreeRange, overlapsAvailability, type AvailabilityPeriod } from "@/lib/cars/availability";

export type RentalDates = { from?: string; to?: string };
export type DateField = "from" | "to";

export function rentalDays(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}

export function selectRentalDay(current: RentalDates, field: DateField, day: string, periods: AvailabilityPeriod[]): RentalDates {
  if (field === "from" || !current.from) {
    return {
      from: day,
      to: current.to && current.to > day && !overlapsAvailability(day, current.to, periods) ? current.to : undefined,
    };
  }
  if (day === current.from) return {};
  if (day < current.from || overlapsAvailability(current.from, day, periods)) return current;
  return { from: current.from, to: day };
}

export function rentalDateConflict({ from, to }: RentalDates, through: string, periods: AvailabilityPeriod[]) {
  if (!from || (!to && from >= through)) return null;
  const end = to ?? addCalendarDays(from, 1);
  if (!overlapsAvailability(from, end, periods)) return null;
  const taken = periods.filter(period => period.start <= end && period.end >= from)
    .reduce((first, period) => period.start < first ? period.start : first, end);
  return { day: taken < from ? from : taken, next: nextFreeRange(from, end, through, periods) };
}
