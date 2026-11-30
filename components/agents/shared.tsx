import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { paymentPeso } from "@/lib/payment-format";
import { agentEarnings, type AgentBooking } from "@/lib/agents/model";
import { staffAction, staffCard } from "@/components/staff/shared";

const status = {
  owed: ["Owed", "bg-[#FFF2D6] text-[#8A5A00]"],
  paid: ["Paid", "bg-[#E3F7EA] text-[#12703A]"],
  pending: ["Trip not finished", "bg-[#EAF4FF] text-[#0A3D91]"],
  void: ["Cancelled", "bg-[#FDE8E8] text-[#A12A2A]"],
  none: ["No markup", "bg-slate-100 text-slate-700"],
} as const;

export function AgentBack({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} data-page-parent className={`${staffAction} gap-2 border-transparent px-0`}><ArrowLeft size={17} aria-hidden />{children}</Link>;
}

export function EarningsStats({ rows }: { rows: AgentBooking[] }) {
  const { owed, paid } = agentEarnings(rows);
  return <dl className="grid grid-cols-2 gap-3">
    <div className={staffCard}><dt>Owed</dt><dd className="mt-1 break-words font-heading text-lg font-bold">{paymentPeso(owed)}</dd></div>
    <div className={staffCard}><dt>Paid so far</dt><dd className="mt-1 break-words font-heading text-lg font-bold">{paymentPeso(paid)}</dd></div>
  </dl>;
}

export function AgentBookingCard({ booking, children }: { booking: AgentBooking; children?: React.ReactNode }) {
  const [label, tone] = status[booking.status];
  return <li className={staffCard}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><strong className="block break-words">{booking.vehicle}</strong><p className="break-words text-[13px] text-[#5B6F89]">{booking.reference}</p></div>
      <strong className="text-[#12703A]">+{paymentPeso(Number(booking.amount))}</strong>
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
      <p className="text-[13px] text-[#5B6F89]">{booking.start_date} to {booking.end_date}</p>
      <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${tone}`}>{label}</span>
    </div>
    {children}
  </li>;
}
