import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AgentBooking, AgentMembership, AgentVehicle } from "./model";

type Db = Awaited<ReturnType<typeof createClient>>;

export const agentContext = cache(async () => {
  await connection();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/agent");
  const { data, error } = await db.rpc("agent_memberships").overrideTypes<AgentMembership[], { merge: false }>();
  if (error) throw new Error("Could not load agent access.");
  if (!Array.isArray(data) || !data[0]) redirect("/account");
  return { db, membership: data[0] };
});

export async function agentVehicles(db: Db) {
  const { data, error } = await db.rpc("agent_vehicles").overrideTypes<AgentVehicle[], { merge: false }>();
  if (error) throw new Error("Could not load vehicles.");
  return Array.isArray(data) ? data : [];
}

export async function agentBookings(db: Db, agentId?: string) {
  const { data, error } = await db.rpc("agent_booking_rows", { p_agent: agentId ?? null }).overrideTypes<AgentBooking[], { merge: false }>();
  if (error) throw new Error("Could not load agent bookings.");
  return Array.isArray(data) ? data : [];
}
