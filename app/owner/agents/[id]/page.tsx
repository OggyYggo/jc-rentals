import { notFound } from "next/navigation";
import { getOwnerContext } from "@/lib/owner-context";
import { agentBookings } from "@/lib/agents/context";
import { agentFields, agentRefPattern, type Agent } from "@/lib/agents/model";
import { AgentSettings, PayAgentControl } from "@/components/agents/owner-controls";
import { InviteStatusRefresh } from "@/components/agents/invite-status-refresh";
import { AgentBack, AgentBookingCard, EarningsStats } from "@/components/agents/shared";
import { staffCard, StaffChip } from "@/components/staff/shared";

export const instant = false;

export default async function AgentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!agentRefPattern.test(id)) notFound();
  const { supabase, owner } = await getOwnerContext();
  const [{ data: agent, error }, rows] = await Promise.all([
    supabase.from("owner_agents").select(agentFields).eq("owner_id",owner.id).eq("id",id).maybeSingle<Agent>(),
    agentBookings(supabase,id),
  ]);
  if (error) throw new Error("Could not load the agent.");
  if (!agent) notFound();
  const owed = rows.filter(row => row.status === "owed");
  return <section className="mx-auto max-w-3xl space-y-4 font-body text-sm text-[#0F2342]">
    {agent.status === "invited" && <InviteStatusRefresh />}
    <AgentBack href="/owner/agents">Agents</AgentBack>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0"><h1 className="break-words font-heading text-2xl font-bold">{agent.name}</h1><p className="break-all text-[#5B6F89]">{agent.email}</p></div>
      <StaffChip status={agent.status} />
    </div>
    <EarningsStats rows={rows} />
    {agent.status !== "removed" && <section className={staffCard}><AgentSettings agent={agent} /></section>}
    <h2 className="font-heading text-lg font-bold">Agent bookings</h2>
    {!rows.length && <p className={staffCard}>This agent has no bookings yet.</p>}
    <ul className="space-y-3">{rows.map(row => <AgentBookingCard key={row.id} booking={row}>
      {row.status === "owed" && <div className="mt-3"><PayAgentControl agent={agent} bookings={[row]} single /></div>}
    </AgentBookingCard>)}</ul>
    {!!owed.length && <div className="sticky bottom-[calc(88px+env(safe-area-inset-bottom))] z-10 border-t border-[#D6E6F7] bg-[#f4f7fc] py-3 lg:bottom-0">
      <PayAgentControl agent={agent} bookings={owed} />
    </div>}
  </section>;
}
