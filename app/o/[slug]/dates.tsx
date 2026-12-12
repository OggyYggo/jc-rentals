"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { RentalDates } from "@/lib/cars/date-selection";

const Picker = dynamic(
  () => import("@/components/customer/rental-date-picker").then((m) => m.RentalDatePicker),
  {
    loading: () => <div className="h-14 animate-pulse rounded-xl bg-blue-50" />,
  },
);

export function Dates({ dates }: { dates: RentalDates }) {
  const router = useRouter();
  return (
    <Picker
      dates={dates}
      onApply={({ from, to }) => {
        const url = new URL(location.href);
        for (const [key, value] of Object.entries({ from, to })) {
          if (value) url.searchParams.set(key, value);
          else url.searchParams.delete(key);
        }
        router.push(url.pathname + url.search + "#dates");
      }}
    />
  );
}
