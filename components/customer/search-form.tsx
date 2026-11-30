"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CarFront, MapPin, Search, UserRound } from "lucide-react";
import { Spinner } from "@/components/loading/Spinner";
import { carsUrl } from "@/lib/cars/searchParams";

import { RentalDatePicker, dateFocus } from "./rental-date-picker";
import type { RentalDates } from "@/lib/cars/date-selection";
import { pickupSuggestions } from "@/lib/cars/pickup-places";

const travelModes = [
  { value: "self", label: "Self-drive", Icon: CarFront },
  { value: "driver", label: "With driver", Icon: UserRound },
] as const;

export function SearchForm() {
  const router = useRouter();
  const [dates, setDates] = useState<RentalDates>({});
  const [location, setLocation] = useState("");
  const [mode, setMode] = useState<"self" | "driver">("self");
  const [vehicle, setVehicle] = useState<"car" | "motorcycle">("car");
  const [searching, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = { vehicle, mode: vehicle === "motorcycle" ? "self" as const : mode, ...dates, pickup: location.trim() || undefined };
    try { window.sessionStorage.setItem("kuyog-car-search", JSON.stringify(search)); } catch { /* Storage is optional. */ }
    startTransition(() => router.push(carsUrl(search)));
  }

  return <form data-intro-card onSubmit={submit} aria-busy={searching} className="relative z-20 mx-auto -mb-[72px] mt-10 w-full max-w-[1040px] rounded-[20px] border border-[#D6E6F7] bg-white p-4 text-left shadow-[0_24px_65px_-30px_rgba(10,61,145,.4)] sm:p-6 lg:-mb-[62px] lg:rounded-3xl">
    <div className="mb-4 flex flex-wrap gap-2">
      <div className="flex rounded-full bg-[#EAF4FF] p-1" role="group" aria-label="Vehicle type">
        {([["car", "Car"], ["motorcycle", "Motorcycle"]] as const).map(([value,label]) => <button key={value} type="button"
          aria-pressed={vehicle === value} onClick={() => setVehicle(value)}
          className={`min-h-11 rounded-full px-4 text-sm font-semibold ${dateFocus} ${vehicle === value ? "bg-[#0A47B1] text-white" : "text-[#0A3D91]"}`}>{label}</button>)}
      </div>
      {vehicle === "car" && <div className="grid w-full grid-cols-2 gap-2 sm:w-auto" role="group" aria-label="Travel mode">
        {travelModes.map(({ value, label, Icon }) => <button key={value} type="button"
          aria-pressed={mode === value} onClick={() => setMode(value)}
          className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold shadow-sm motion-safe:transition-colors active:shadow-none sm:px-4 ${dateFocus} ${mode === value ? "border-[#0A47B1] bg-[#0A47B1] text-white hover:border-[#0A3D91] hover:bg-[#0A3D91]" : "border-[#8BA9CC] bg-white text-[#0A3D91] hover:border-[#0A47B1] hover:bg-[#EAF4FF]"}`}>
          <Icon size={17} aria-hidden className="shrink-0" />
          {label}
        </button>)}
      </div>}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_auto] lg:items-end">
      <RentalDatePicker dates={dates} onApply={setDates} pickupId="pickup-date"/>
      <label className="text-[13px] font-semibold text-[#0F2342]">Where
        <span className="mt-1 flex min-h-12 items-center gap-2 rounded-xl border border-[#D6E6F7] px-3 focus-within:ring-2 focus-within:ring-[#0A47B1]">
          <MapPin size={17} aria-hidden className="shrink-0 text-[#0A47B1]"/>
          <input list="bohol-pickup-locations" placeholder="Airport, hotel or town" maxLength={80} value={location}
            onChange={event => setLocation(event.target.value)} className="h-11 w-full min-w-0 text-base outline-none placeholder:text-[#5B6F89] md:text-sm"/>
        </span>
        <datalist id="bohol-pickup-locations">{pickupSuggestions.map(place => <option key={place} value={place}/>)}</datalist>
      </label>
      <button disabled={searching} aria-busy={searching} className={`motion-search-button flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#0A47B1] px-6 text-sm font-semibold text-white hover:bg-[#0A3D91] disabled:opacity-70 ${dateFocus}`}>
        {searching ? <><Spinner className="size-4 text-white" label="Searching"/>Searching…</> : <><Search size={17} aria-hidden/>Search</>}
      </button>
    </div>
  </form>;
}
