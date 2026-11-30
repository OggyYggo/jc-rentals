import Link from "next/link";
import Image from "next/image";
import { CarFront } from "lucide-react";
import { carPhotoUrl } from "@/lib/car-photo";
import { agentModeLabel, type AgentVehicle } from "@/lib/agents/model";
import { paymentPeso } from "@/lib/payment-format";
import { staffCard } from "@/components/staff/shared";
import { ShareAgentVehicle } from "./share";

export function AgentVehicleList({ vehicles, agentId }: { vehicles: AgentVehicle[]; agentId: string }) {
  if (!vehicles.length) return <p className={staffCard}>Your owner has no active vehicles yet.</p>;
  return <ul className="space-y-2">{vehicles.map(vehicle => {
    const photo = carPhotoUrl(vehicle.photo ?? "");
    return <li key={`${vehicle.car_id}:${vehicle.mode}`} className={`${staffCard} flex flex-wrap items-center gap-2`}>
      <Link href={`/agent/vehicles/${vehicle.car_id}?mode=${vehicle.mode}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-[#0A47B1]">
        <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#EAF4FF] text-[#0A47B1]">
          {photo ? <Image src={photo} alt="" fill sizes="48px" className="object-cover" /> : <CarFront size={20} aria-hidden />}
        </span>
        <span className="min-w-0"><strong className="block break-words">{vehicle.vehicle}</strong>
          <span className="block text-[13px] text-[#5B6F89]">{agentModeLabel(vehicle.mode)} · Owner {paymentPeso(Number(vehicle.owner_rate))}/day · +{paymentPeso(Number(vehicle.markup))}</span>
        </span>
      </Link>
      <ShareAgentVehicle vehicle={vehicle} agentId={agentId} />
    </li>;
  })}</ul>;
}
