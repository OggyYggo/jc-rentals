import { BadgeCheck, BedDouble, Check, ChevronDown, Clock3, ExternalLink, Fuel, Gauge, IdCard, Info, MapPin, Tag, Utensils, User, X, ShieldCheck } from "lucide-react";
import { cancellationPreview, cancellationRule, formatCutoff, refundMoney, refundOwnerCopy } from "@/lib/cancellation";
import { paymentProviders, type PaymentProvider } from "@/lib/payments/providers";
import { cancellationPolicy } from "@/lib/policies/cancellation";

type Rate = {
  mode: string;
  notes: string | null;
  fuel_policy: string | null;
  mileage_limit: string | null;
  minimum_age: number | null;
  license_required: boolean;
  included_hours: number | null;
  overtime_per_hour: number | null;
  fuel_included: boolean;
  driver_meals_included: boolean;
  accommodation_included: boolean;
  coverage_area: string | null;
};

type Props = {
  start?: string;
  hours: number;
  percent: number;
  pickupHour: number;
  reservation: number;
  withDriver: boolean;
  pickup?: string;
  rate?: Rate;
  paymentMethods: { provider: PaymentProvider }[];
};

const sectionLabel = "font-body text-[13px] font-semibold uppercase tracking-[1.2px] text-[#5B6F89]";
const tileClass = "min-w-0 rounded-xl border border-[#D6E6F7] bg-[#EAF4FF] p-3 text-[#0F2342]";

function RequirementTile({ icon: Icon, label, value }: { icon: typeof User; label: string; value: React.ReactNode }) {
  return <div className={tileClass}>
    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5B6F89]"><Icon size={17} aria-hidden="true"/>{label}</div>
    <div className="mt-2 text-sm font-semibold">{value}</div>
  </div>;
}

function IncludedTile({ icon: Icon, label, included }: { icon: typeof Fuel; label: string; included: boolean }) {
  return <div className={tileClass}>
    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5B6F89]"><Icon size={17} aria-hidden="true"/>{label}</div>
    <span className={`mt-2 inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold ${included ? "bg-[#E3F7EA] text-[#0B4A27]" : "bg-[#F3F9FF] text-[#5B6F89]"}`}>
      {included ? <Check size={15} aria-hidden="true"/> : <X size={15} aria-hidden="true"/>}{included ? "Included" : "Not included"}
    </span>
  </div>;
}

function FreeCancelBanner({ cutoff }: { cutoff: string }) {
  return <div className="flex gap-3 rounded-2xl border border-[#BFE6CB] bg-[#E3F7EA] p-4 text-[#0B4A27]">
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white"><Check size={19} aria-hidden="true"/></span>
    <div><h3 className="font-heading text-base font-bold">Free cancellation</h3><p className="mt-0.5 text-sm">until {cutoff}</p></div>
  </div>;
}

function CancelTimeline({ hours, percent, deadline, pickupDate, reservation, fee, refund }: {
  hours: number; percent: number; deadline: Date | null; pickupDate?: string; reservation: number; fee: number; refund: number;
}) {
  const cutoff = deadline ? formatCutoff(deadline.toISOString()) : `${hours} hours before pickup`;
  const pickupLabel = pickupDate
    ? new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" }).format(new Date(`${pickupDate}T00:00:00+08:00`))
    : "date";
  return <section aria-label={cancellationRule(hours, percent)} className="space-y-3">
    <h3 className={sectionLabel}>How cancelling works</h3>
    <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-[#F2B84B]"><span className="w-[60%] bg-[#12703A]"/></div>
    <div className="flex flex-wrap justify-between gap-x-2 text-[13px] font-semibold text-[#5B6F89]"><span>Now</span><span>Cutoff {cutoff}</span><span>Pickup {pickupLabel}</span></div>
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-[#BFE6CB] bg-[#E3F7EA] p-4"><h4 className="font-heading font-bold text-[#0B4A27]">Before the cutoff</h4><p className="mt-1 text-sm">Full refund of your verified down payment.</p></div>
      <div className="rounded-xl border border-[#F2B84B] bg-[#FFF2D6] p-4"><h4 className="font-heading font-bold text-[#8A5A00]">After the cutoff</h4><p className="mt-1 text-sm">The owner keeps {percent}% of your verified down payment.</p></div>
    </div>
    {reservation > 0 && <p className="rounded-xl border border-dashed border-[#A9C5E2] bg-[#F3F9FF] p-3 text-sm">Example: on a verified down payment of {refundMoney(reservation)}, the owner keeps {refundMoney(fee)} and you receive {refundMoney(refund)}.</p>}
    <p className="flex gap-2 rounded-xl border-l-4 border-[#0A47B1] bg-[#F3F9FF] p-3 text-sm"><Info size={18} className="shrink-0 text-[#0A47B1]" aria-hidden="true"/>If the owner cancels, your verified down payment is refunded in full.</p>
    <p className="text-[13px] text-[#5B6F89]">{refundOwnerCopy}</p>
  </section>;
}

function Requirements({ rate, withDriver }: { rate: Rate; withDriver: boolean }) {
  const tiles = withDriver ? <>
    {rate.included_hours != null && <RequirementTile icon={Clock3} label="Included hours" value={`${rate.included_hours} hours`}/>}
    {rate.overtime_per_hour != null && <RequirementTile icon={Tag} label="Extra hour price" value={refundMoney(rate.overtime_per_hour)}/>}
    <IncludedTile icon={Fuel} label="Fuel" included={rate.fuel_included}/>
    <IncludedTile icon={Utensils} label="Driver meals" included={rate.driver_meals_included}/>
    <IncludedTile icon={BedDouble} label="Accommodation" included={rate.accommodation_included}/>
    {rate.coverage_area && <RequirementTile icon={MapPin} label="Coverage area" value={rate.coverage_area}/>}
  </> : <>
    <RequirementTile icon={rate.license_required ? IdCard : BadgeCheck} label="Driver’s license" value={rate.license_required ? "Required" : "Not required"}/>
    {rate.minimum_age != null && <RequirementTile icon={User} label="Minimum age" value={`${rate.minimum_age} years`}/>}
    {rate.fuel_policy && <RequirementTile icon={Fuel} label="Fuel" value={rate.fuel_policy}/>}
    {rate.mileage_limit && <RequirementTile icon={Gauge} label="Mileage" value={rate.mileage_limit}/>}
  </>;
  const hasRequirements = withDriver
    ? rate.included_hours != null || rate.overtime_per_hour != null || rate.fuel_included != null || rate.driver_meals_included != null || rate.accommodation_included != null || Boolean(rate.coverage_area)
    : rate.license_required != null || rate.minimum_age != null || Boolean(rate.fuel_policy) || Boolean(rate.mileage_limit);
  if (!hasRequirements) return null;
  return <section className="space-y-3"><h3 className={sectionLabel}>Requirements</h3><div className={`grid gap-2 ${withDriver ? "grid-cols-1 md:grid-cols-3" : "grid-cols-2 md:grid-cols-4"}`}>{tiles}</div></section>;
}

export function RentalTerms({ start, hours, percent, pickupHour, reservation, withDriver, pickup, rate, paymentMethods }: Props) {
  const { deadline, fee, refund } = cancellationPreview({ start, pickupTime: withDriver ? pickup : undefined, pickupHour: withDriver ? undefined : pickupHour, hours, reservation, percent });
  const cutoff = deadline ? formatCutoff(deadline.toISOString()) : `${hours} hours before pickup`;
  return <details id="rental-terms" className="group rounded-[22px] border border-[#D6E6F7] bg-white p-[18px] shadow-[0_10px_30px_rgba(15,35,66,.06)] max-md:order-5!">
    <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[40px_minmax(0,1fr)_20px] items-center gap-x-3 gap-y-2 rounded-xl text-[#0F2342] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A47B1] [&::-webkit-details-marker]:hidden">
      <span className="row-span-2 flex size-10 items-center justify-center rounded-xl bg-[#EAF4FF] text-[#0A47B1]"><ShieldCheck size={22} aria-hidden="true"/></span>
      <span className="min-w-0"><span className="block font-heading text-base font-bold">Rental terms</span><span className="mt-0.5 block text-[13px] text-[#5B6F89]">Cancellation, requirements and payments</span></span>
      <ChevronDown size={20} aria-hidden="true" className="col-start-3 row-start-1 text-[#0A47B1] transition-transform group-open:rotate-180"/>
      <span className="terms-chip col-start-2 col-end-4 inline-flex min-w-0 w-fit max-w-full rounded-full border border-[#BFE6CB] bg-[#E3F7EA] px-3 py-2 text-center text-[13px] font-semibold leading-tight text-[#0B4A27] group-open:hidden">Free cancellation until {cutoff}</span>
    </summary>
    <div className="mt-4 space-y-5 border-t border-[#D6E6F7] pt-4 text-[#0F2342]">
      <FreeCancelBanner cutoff={cutoff}/>
      <CancelTimeline hours={hours} percent={percent} deadline={deadline} pickupDate={start} reservation={reservation} fee={fee} refund={refund}/>
      {rate && <Requirements rate={rate} withDriver={withDriver}/>}
      {rate?.notes && <section className="space-y-2"><h3 className={sectionLabel}>Note from the owner</h3><p className="whitespace-pre-wrap break-words rounded-xl border-l-4 border-[#0A47B1] bg-[#F3F9FF] p-3 text-sm">{rate.notes}</p></section>}
      {paymentMethods.length > 0 && <section className="space-y-3"><h3 className={sectionLabel}>Accepted payments</h3><div className="flex flex-wrap gap-2">{paymentMethods.map(({ provider }) => <span key={provider} className="inline-flex min-h-9 items-center rounded-full border border-[#D6E6F7] bg-[#F3F9FF] px-3 text-[13px] font-semibold text-[#0F2342]">{paymentProviders[provider].label}</span>)}</div></section>}
      <a href={cancellationPolicy.termsHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg font-body text-sm font-semibold text-[#0A47B1] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]">Read the full terms<ExternalLink size={16} aria-hidden="true"/></a>
    </div>
  </details>;
}
