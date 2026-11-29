"use client";

import { useRef, useState, useTransition, type ReactNode, type Ref } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Dialog } from "@/components/ui/dialog";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { Popover, PopoverContent, PopoverTitle } from "@/components/ui/popover";
import { SkeletonBlock } from "@/components/loading/PageSkeletons";
import { useConnectionStatus } from "@/lib/connection/provider";
import { addCalendarDays, localCalendarDate, type AvailabilityPeriod } from "@/lib/cars/availability";
import { rentalDateConflict, rentalDays, selectRentalDay, type DateField, type RentalDates } from "@/lib/cars/date-selection";
import { paymentPeso } from "@/lib/payment-format";
import { AvailabilityCalendar, availabilityErrorMessage, useDesktopCalendar } from "./availability-calendar";

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const weekdayDate = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const noPeriods: AvailabilityPeriod[] = [];

export const dateFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]";
const primary = `inline-flex min-h-11 items-center justify-center rounded-full bg-[#0A47B1] px-4 text-sm font-semibold text-white disabled:bg-[#EAF4FF] disabled:text-[#5B6F89] ${dateFocus}`;
const secondary = `inline-flex min-h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold text-[#0A3D91] disabled:opacity-50 ${dateFocus}`;
const fields = [{ key: "from", label: "Pickup" }, { key: "to", label: "Return" }] as const;

export function browseDateBounds(to?: string) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const windowEnd = addCalendarDays(today, 120);
  return { today, through: to && to > windowEnd ? to : windowEnd };
}

type PickerData = {
  dates: RentalDates; today: string; through: string;
  periods?: AvailabilityPeriod[] | null; rate?: number;
};

function dateText(day?: string) {
  return day ? weekdayDate.format(localCalendarDate(day)) : "Add date";
}

export function DatesConflict({ conflict, onNext }: {
  conflict: NonNullable<ReturnType<typeof rentalDateConflict>>; onNext: (dates: RentalDates) => void;
}) {
  const taken = shortDate.format(localCalendarDate(conflict.day));
  const next = conflict.next;
  return <div className="rounded-xl bg-[#FDE8E8] px-3 py-2 text-[13px] text-[#A12A2A]">
    <p role="status" className="font-bold">{taken} is taken</p>
    <p>Choose dates that end before {taken}{next ? ", or try the next free dates." : "."}</p>
    {next && <button type="button" onClick={() => onNext({ from: next.start, to: next.end })} className={`mt-1 min-h-11 rounded-lg px-2 font-semibold underline ${dateFocus}`}>
      {shortDate.format(localCalendarDate(next.start))} to {shortDate.format(localCalendarDate(next.end))}
    </button>}
  </div>;
}

export function AvailabilityRetry() {
  const router = useRouter();
  const offline = useConnectionStatus() === "offline";
  const [retrying, retry] = useTransition();
  return <div aria-busy={retrying} className="rounded-xl bg-[#FDE8E8] p-3 text-[13px] font-medium text-[#A12A2A]">
    <p role="status">{availabilityErrorMessage}</p>
    <button type="button" disabled={offline || retrying} onClick={() => retry(() => router.refresh())} className={secondary}>{retrying ? "Trying again…" : "Try again"}</button>
  </div>;
}

export function DateCalendarSkeleton() {
  return <div role="status" aria-label="Loading availability" className="mx-auto w-full max-w-[308px] space-y-2 py-2">
    <SkeletonBlock className="mx-auto h-8 w-40"/>
    <div className="grid grid-cols-7 gap-1">{Array.from({ length: 35 }, (_, day) => <SkeletonBlock key={day} className="aspect-square rounded-full"/>)}</div>
  </div>;
}

function DateCell({ day, label, active, onClick, id, disabled, external, expanded, buttonRef }: {
  day?: string; label: string; active?: boolean; onClick: (button: HTMLButtonElement) => void;
  id?: string; disabled?: boolean; external?: boolean; expanded?: boolean; buttonRef?: Ref<HTMLButtonElement>;
}) {
  return <button ref={buttonRef} id={id} type="button" disabled={disabled} aria-haspopup={external ? "dialog" : undefined}
    aria-expanded={external ? expanded : undefined} aria-pressed={external ? undefined : active} onClick={event => onClick(event.currentTarget)}
    className={`min-h-12 min-w-0 rounded-xl border-2 px-2 py-1 text-left disabled:opacity-50 ${dateFocus} ${active ? "border-[#0A47B1] bg-[#F3F9FF] ring-2 ring-[#EAF4FF]" : "border-[#D6E6F7] bg-white"}`}>
    <span className="block text-[13px] font-medium text-[#5B6F89]">{label}</span>
    <span className={`block text-[13px] font-bold ${day ? "text-[#0F2342]" : "text-[#0A3D91]"}`}>{dateText(day)}</span>
  </button>;
}

type Draft = { dates: RentalDates; field: DateField; month: Date };

function DateContent({ today, through, periods = noPeriods, rate, draft, setDraft, months, busy, onApply, inline, canClear }: Omit<PickerData, "dates"> & {
  draft: Draft; setDraft: (draft: Draft) => void; months: number; busy?: boolean;
  onApply: (dates: RentalDates) => void; inline?: boolean; canClear?: boolean;
}) {
  const { dates, field, month } = draft;
  const conflict = periods && rentalDateConflict(dates, through, periods);
  const days = dates.from && dates.to && !conflict ? rentalDays(dates.from, dates.to) : 0;
  const [cleared, setCleared] = useState(false);
  const ready = periods !== null && !busy && (days > 0 || (cleared && canClear));
  const label = ready ? "Done" : dates.from ? "Choose return date" : "Choose pickup date";

  function onDay(day: string) {
    if (!periods) return;
    const next = selectRentalDay(inline && field === "from" ? {} : dates, field, day, periods);
    setCleared(false);
    setDraft({ ...draft, dates: next, field: next.from ? "to" : "from" });
    if (inline && next.from && next.to) onApply(next);
  }

  function onNext(next: RentalDates) {
    setCleared(false);
    setDraft({ dates: next, field: "to", month: localCalendarDate(next.from ?? today) });
    if (inline) onApply(next);
  }

  return <>
    <div className="space-y-3">
      {!inline && <div className="grid grid-cols-2 gap-2">
        {fields.map(({ key, label }) => <DateCell key={key} label={label} day={dates[key]} active={field === key}
          onClick={() => setDraft({ ...draft, field: key === "to" && !dates.from ? "from" : key, month: dates[key] ? localCalendarDate(dates[key]) : month })}/>)}
      </div>}
      {conflict && <DatesConflict conflict={conflict} onNext={onNext}/>}
      {periods === null ? <AvailabilityRetry/> : busy ? <DateCalendarSkeleton/> : <AvailabilityCalendar today={today} through={through}
        periods={periods} dates={dates} field={field} month={month} months={months} onMonth={next => setDraft({ ...draft, month: next })} onDay={onDay}/>}
      <div aria-live="polite" aria-atomic="true">
        {!busy && periods !== null && (days > 0 ? <div className="flex justify-between gap-2 rounded-xl bg-[#EAF4FF] px-3 py-2 text-sm font-semibold">
          <span className="sr-only">{dateText(dates.from)} to {dateText(dates.to)}, </span>
          <span>{days} {days === 1 ? "day" : "days"}</span>{rate !== undefined && <span>{paymentPeso(days * rate)} total</span>}
        </div> : dates.from && field === "to" && !dates.to && !conflict ? <p className="text-center text-[13px] font-medium text-[#5B6F89]">Now pick your return date</p> : null)}
      </div>
    </div>
    {!inline && <div className="sticky bottom-0 -mx-3 mt-3 flex gap-2 border-t border-[#E3EEF9] bg-white px-3 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] md:static md:mx-0 md:px-0 md:pb-0">
      {(dates.from || dates.to) && <button type="button" className={secondary} disabled={busy} onClick={() => {
        setCleared(true);
        setDraft({ dates: {}, field: "from", month: localCalendarDate(today) });
      }}>Clear</button>}
      <button type="button" disabled={!ready} onClick={() => onApply(dates)} className={`${primary} flex-1`}>{label}</button>
    </div>}
  </>;
}

export function InlineRentalCalendar({ dates, today, busy, onApply, ...props }: PickerData & { busy?: boolean; onApply: (dates: RentalDates) => void }) {
  const [draft, setDraft] = useState<Draft>({
    dates, field: "from", month: localCalendarDate(dates.from ?? today),
  });
  return <DateContent {...props} today={today} draft={draft} setDraft={setDraft} months={2} busy={busy} onApply={onApply} inline/>;
}

export function RentalDatePicker({ dates, today, through, onApply, edit, pending, invalid, pickupId, compact, ...data }: Partial<Pick<PickerData, "today" | "through">> & Omit<PickerData, "today" | "through"> & {
  onApply: (dates: RentalDates) => void; edit?: boolean; pending?: boolean; invalid?: boolean; pickupId?: string; compact?: boolean;
}) {
  const desktop = useDesktopCalendar();
  const opener = useRef<HTMLButtonElement>(null);
  const firstField = useRef<HTMLButtonElement>(null);
  const anchor = () => opener.current ?? firstField.current;
  const [draft, setDraft] = useState<Draft | null>(() =>
    invalid && today ? { dates: {}, field: "from", month: localCalendarDate(today) } : null);
  const activeBounds = today && through ? { today, through } : undefined;
  const [bounds, setBounds] = useState(activeBounds);

  function open(field: DateField, button: HTMLButtonElement) {
    const limit = activeBounds ?? browseDateBounds(dates.to);
    const current = invalid || !dates.from || dates.from < limit.today ? {} : dates;
    opener.current = button;
    setBounds(limit);
    setDraft({ dates: current, field: field === "to" && !current.from ? "from" : field, month: localCalendarDate(current[field] ?? current.from ?? limit.today) });
  }

  const close = () => setDraft(null);
  const content = draft && bounds && <DateContent {...bounds} {...data} draft={draft} setDraft={setDraft} months={desktop ? 2 : 1} canClear={Boolean(dates.from && dates.to)}
    onApply={next => { close(); onApply(next); }}/>;
  const titleClass = "font-heading text-xl font-bold";
  const closeClass = `grid size-11 shrink-0 place-items-center rounded-xl text-[#0A3D91] ${dateFocus}`;
  const closeIcon = <X size={21} aria-hidden/>;
  const heading = (title: ReactNode, button: ReactNode) => <div className="mb-2 flex items-center justify-between gap-2">{title}{button}</div>;

  return <>
    {edit && dates.from && dates.to ? <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-sm font-semibold">{dateText(dates.from)} → {dateText(dates.to)}</p>
      <button type="button" disabled={pending} aria-haspopup="dialog" aria-expanded={Boolean(draft)} onClick={event => open("from", event.currentTarget)} className={secondary}>Edit<span className="sr-only"> dates</span></button>
    </div> : <div className={`grid grid-cols-2 gap-2 ${compact ? "min-w-0" : ""}`}>
      {fields.map(({ key, label }) => <DateCell key={key} id={key === "from" ? pickupId : undefined} buttonRef={key === "from" ? firstField : undefined} external expanded={Boolean(draft)} label={label} day={dates[key]} disabled={pending} onClick={button => open(key, button)}/>)}
    </div>}
    {desktop ? <Popover open={Boolean(draft)} onOpenChange={open => { if (!open) close(); }} modal="trap-focus">
      <PopoverContent anchor={anchor} finalFocus={anchor} className="theme-public w-max max-w-[calc(100vw-1rem)] max-h-[min(90dvh,var(--available-height))] overflow-auto rounded-2xl bg-white p-3 font-body motion-reduce:animate-none">
        {heading(<PopoverTitle className={titleClass}>Pick your dates</PopoverTitle>, <PopoverPrimitive.Close aria-label="Close dates" className={closeClass}>{closeIcon}</PopoverPrimitive.Close>)}
        {content}
      </PopoverContent>
    </Popover> : <Dialog.Root open={Boolean(draft)} onOpenChange={open => { if (!open) close(); }}>
      <ResponsiveSheet desktopFrom="lg" finalFocus={anchor} className="rental-date-sheet px-3 pt-2 pb-0">
        <div aria-hidden className="mx-auto my-1 h-1 w-9 rounded-full bg-[#D6E6F7]"/>
        {heading(<Dialog.Title className={titleClass}>Pick your dates</Dialog.Title>, <Dialog.Close aria-label="Close dates" className={closeClass}>{closeIcon}</Dialog.Close>)}
        {content}
      </ResponsiveSheet>
    </Dialog.Root>}
  </>;
}
