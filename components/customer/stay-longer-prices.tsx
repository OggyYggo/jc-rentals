import { Check } from "lucide-react";
import { dailyRateFor, type RateTier } from "@/lib/pricing";
import { paymentPeso } from "@/lib/payment-format";

export function StayLongerPrices({ baseRate, tiers, days }: { baseRate: number; tiers: RateTier[]; days: number }) {
  if (!tiers.length) return null;
  const ordered = [...tiers].sort((a, b) => a.minDays - b.minDays);
  const chosen = days > 0 ? dailyRateFor(baseRate, ordered, days).tier : null;
  const rows = [
    { label: ordered[0].minDays === 2 ? "1 day" : `1–${ordered[0].minDays - 1} days`, rate: baseRate, tier: null as RateTier | null },
    ...ordered.map((tier, index) => ({
      label: ordered[index + 1] ? `${tier.minDays}–${ordered[index + 1].minDays - 1} days` : `${tier.minDays}+ days`,
      rate: tier.dailyRate,
      tier,
    })),
  ];
  return <section className="min-w-0 rounded-2xl border border-[#D6E6F7] bg-white p-4 shadow-[0_8px_24px_-22px_rgba(15,35,66,.35)] sm:p-5 max-md:order-3!">
    <h2 className="font-heading text-base font-bold text-[#0F2342]">Stay longer, pay less</h2>
    <p className="mt-1 text-[13px] text-[#5B6F89]">Lower daily prices apply to your whole rental.</p>
    <div className="mt-3 overflow-hidden rounded-xl border border-[#D6E6F7]">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#F3F9FF] text-[13px] text-[#5B6F89]"><tr><th scope="col" className="px-3 py-2 font-semibold">Rental length</th><th scope="col" className="px-3 py-2 text-right font-semibold">Price per day</th></tr></thead>
        <tbody>{rows.map((row, index) => {
          const active = days > 0 && (chosen ? row.tier?.minDays === chosen.minDays : !row.tier);
          return <tr key={`${row.label}-${index}`} aria-current={active ? "true" : undefined} className={`border-t border-[#EAF1F8] ${active ? "bg-[#E3F7EA]" : "bg-white"}`}>
            <th scope="row" className="px-3 py-2.5 font-medium text-[#0F2342]">{row.label}{active && <span className="ml-2 inline-flex min-h-6 items-center gap-1 rounded-full bg-white px-2 text-[12px] font-semibold text-[#0B4A27]"><Check size={13} aria-hidden="true"/>Your dates</span>}</th>
            <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-[#0F2342]">{paymentPeso(row.rate)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <p className="mt-3 text-[13px] leading-5 text-[#5B6F89]">The lower price applies to the whole rental, not only the extra days.</p>
  </section>;
}
