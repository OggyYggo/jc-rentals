import Link from "next/link";
import { getOwnerContext } from "@/lib/owner-context";
import { agentBookings } from "@/lib/agents/context";
import { agentFields, type Agent } from "@/lib/agents/model";
import { InviteAgentControl } from "@/components/agents/owner-controls";
import { InviteStatusRefresh } from "@/components/agents/invite-status-refresh";
import { staffCard, StaffChip } from "@/components/staff/shared";
import { ownerInitials } from "@/components/owner/ui";
import { paymentPeso } from "@/lib/payment-format";

export const instant = false;

export default async function OwnerAgentsPage() {
  const { supabase, owner } = await getOwnerContext();
  const [agents, bookings] = await Promise.all([
    supabase.from("owner_agents").select(agentFields).eq("owner_id",owner.id).order("created_at",{ ascending: false }).returns<Agent[]>(),
    agentBookings(supabase),
  ]);
  if (agents.error) throw new Error("Could not load agents.");
  const summaries = new Map<string,{ count: number; owed: number }>();
  for (const booking of bookings) {
    const summary = summaries.get(booking.agent_id) ?? { count: 0, owed: 0 };
    summary.count++;
    if (booking.status === "owed") summary.owed += Number(booking.amount);
    summaries.set(booking.agent_id,summary);
  }
  const month = new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "Asia/Manila" });
  return <section className="mx-auto max-w-3xl space-y-4 font-body text-sm text-[#0F2342]">
    {agents.data?.some(agent => agent.status === "invited") && <InviteStatusRefresh />}
    <div className="flex items-center justify-between gap-3"><h1 className="font-heading text-3xl font-bold">Your agents</h1><InviteAgentControl /></div>
    <div className={`${staffCard} space-y-2 bg-[#F3F9FF]!`}>
      <p>Agents add their own markup on top of your price. You collect the money from the customer, then pay the agent their markup.</p>
      <p className="text-[#5B6F89]">You and your agent settle the markup between you. We only record it.</p>
    </div>
    {!agents.data?.length && <p className={staffCard}>No agents yet. Add someone who brings customers to your business.</p>}
    <ul className="space-y-2">{agents.data?.map(agent => {
      const summary = summaries.get(agent.id);
      return <li key={agent.id}><Link href={`/owner/agents/${agent.id}`} className={`${staffCard} flex min-h-14 flex-wrap items-center gap-3 focus-visible:outline-2 focus-visible:outline-[#0A47B1]`}>
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-[#EAF4FF] font-bold text-[#0A47B1]">{ownerInitials(agent.name)}</span>
        <span className="min-w-0 flex-1"><strong className="block break-words">{agent.name}</strong><span className="block text-[13px] text-[#5B6F89]">{summary?.count ?? 0} bookings · since {month.format(new Date(agent.created_at))}</span></span>
        <StaffChip status={agent.status} />
        {agent.status === "active" && <span className="rounded-full bg-[#FFF2D6] px-2.5 py-1 text-[13px] font-semibold text-[#8A5A00]">{paymentPeso(summary?.owed ?? 0)} owed</span>}
      </Link></li>;
    })}</ul>
  </section>;
}
