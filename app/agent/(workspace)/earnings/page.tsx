import Link from "next/link";
import { agentBookings, agentContext } from "@/lib/agents/context";
import { AgentBookingCard, EarningsStats } from "@/components/agents/shared";
import { staffAction, staffCard } from "@/components/staff/shared";

const options = ["owed","paid","all"] as const;

export default async function AgentEarningsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const [{ db },{ show }] = await Promise.all([agentContext(),searchParams]);
  const rows = await agentBookings(db);
  const active = show === "owed" || show === "paid" ? show : "all";
  const visible = active === "all" ? rows : rows.filter(row => row.status === active);
  return <>
    <h1 className="font-heading text-3xl font-bold">Earnings</h1>
    <EarningsStats rows={rows} />
    <nav aria-label="Earnings filter" className="grid grid-cols-3 gap-2">
      {options.map(option => <Link key={option} href={`/agent/earnings?show=${option}`} aria-current={active === option ? "page" : undefined}
        className={`${staffAction} capitalize ${active === option ? "bg-[#EAF4FF] font-bold" : "bg-white"}`}>{option}</Link>)}
    </nav>
    {!visible.length && <p className={staffCard}>{rows.length ? "No bookings in this view." : "No earnings yet. Share a vehicle to get started."}</p>}
    <ul className="space-y-2">{visible.map(row => <AgentBookingCard key={row.id} booking={row} />)}</ul>
    <p className="text-[13px] text-[#5B6F89]">Earnings count after the trip is completed. The owner pays you and marks it as paid.</p>
  </>;
}
