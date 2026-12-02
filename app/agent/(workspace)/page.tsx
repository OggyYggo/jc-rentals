import Link from "next/link";
import { agentBookings, agentContext, agentVehicles } from "@/lib/agents/context";
import { agentEarnings } from "@/lib/agents/model";
import { manilaMonth } from "@/lib/booking-revenue";
import { paymentPeso } from "@/lib/payment-format";
import { AgentVehicleList } from "@/components/agents/vehicles";
import { AgentSignInGuide } from "@/components/agents/sign-in-guide";
import { staffAction, staffCard } from "@/components/staff/shared";

export default async function AgentHome() {
  const { db,membership } = await agentContext();
  const [rows,vehicles] = await Promise.all([agentBookings(db,membership.id),agentVehicles(db)]);
  const { owed } = agentEarnings(rows);
  const month = manilaMonth(new Date());
  const monthly = agentEarnings(rows.filter(row => row.earned_at && manilaMonth(new Date(row.earned_at)) === month));
  return <>
    <header><p className="font-semibold text-[#0A47B1]">Agent for {membership.business}</p><h1 className="mt-1 break-words font-heading text-3xl font-bold">Hi, {membership.name}</h1><Link href="/agent/messages" className={`${staffAction} mt-3 inline-flex`}>Booking messages</Link></header>
    <section className="rounded-2xl bg-[#0A47B1] p-5 text-white">
      <h2 className="font-semibold">The owner owes you</h2>
      <p className="mt-1 break-words font-heading text-4xl font-bold">{paymentPeso(owed)}</p>
      <p className="mt-1">From {rows.filter(row => row.status === "owed").length} completed bookings</p>
    </section>
    <dl className="grid grid-cols-2 gap-3">
      <div className={staffCard}><dt>This month</dt><dd className="break-words text-lg font-bold">{paymentPeso(monthly.owed+monthly.paid)}</dd></div>
      <div className={staffCard}><dt>Bookings</dt><dd className="text-lg font-bold">{rows.length}</dd></div>
    </dl>
    {membership.active ? <section className="space-y-2">
      <div className="flex items-center justify-between gap-2"><h2 className="font-heading text-lg font-bold">Your vehicles</h2><Link href="/agent/vehicles" className={staffAction}>View all</Link></div>
      <AgentVehicleList vehicles={vehicles.slice(0,5)} agentId={membership.id} />
    </section> : <p className={staffCard}>You have read-only access to your earnings history.</p>}
    <AgentSignInGuide />
  </>;
}
