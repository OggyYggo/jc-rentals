import { notFound } from "next/navigation";
import { agentContext, agentVehicles } from "@/lib/agents/context";
import { agentRefPattern } from "@/lib/agents/model";
import { AgentBack } from "@/components/agents/shared";
import { MarkupForm } from "@/components/agents/markup-form";

export default async function AgentVehicle({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const [{ id },{ mode },{ db,membership }] = await Promise.all([params,searchParams,agentContext()]);
  if (!membership.active || !agentRefPattern.test(id)) notFound();
  const vehicles = await agentVehicles(db);
  const vehicle = vehicles.find(item => item.car_id === id && (!mode || item.mode === mode));
  if (!vehicle) notFound();
  return <div className="mx-auto max-w-xl space-y-3">
    <AgentBack href="/agent/vehicles">Vehicles</AgentBack>
    <h1 className="font-heading text-3xl font-bold">Set your markup</h1>
    <MarkupForm key={`${id}:${vehicle.mode}`} agentId={membership.id} vehicle={vehicle} />
  </div>;
}
