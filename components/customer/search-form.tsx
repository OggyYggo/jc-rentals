"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { Spinner } from "@/components/loading/Spinner";
import { carsUrl } from "@/lib/cars/searchParams";

import { RentalDatePicker, dateFocus } from "./rental-date-picker";
import type { RentalDates } from "@/lib/cars/date-selection";
import { pickupSuggestions } from "@/lib/cars/pickup-places";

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
      {vehicle === "car" && <div className="flex gap-1" role="group" aria-label="Travel mode">
        {([["self", "Self-drive"], ["driver", "With driver"]] as const).map(([value, label]) => <button key={value} type="button"
          aria-pressed={mode === value} onClick={() => setMode(value)}
          className={`min-h-11 rounded-md border-b-2 px-3 text-sm font-semibold ${dateFocus} ${mode === value ? "border-[#0A47B1] text-[#0A47B1]" : "border-transparent text-[#5B6F89]"}`}>{label}</button>)}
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
