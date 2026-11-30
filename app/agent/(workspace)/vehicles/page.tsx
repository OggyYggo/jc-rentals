import { agentContext, agentVehicles } from "@/lib/agents/context";
import { AgentVehicleList } from "@/components/agents/vehicles";
import { staffCard } from "@/components/staff/shared";

export default async function AgentVehicles() {
  const { db, membership } = await agentContext();
  const vehicles = await agentVehicles(db);
  return <><h1 className="font-heading text-3xl font-bold">Vehicles</h1>
    {membership.active ? <AgentVehicleList vehicles={vehicles} agentId={membership.id} />
      : <p className={staffCard}>You have read-only access to your earnings history.</p>}
  </>;
}
