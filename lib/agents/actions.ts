"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOwnerContext } from "@/lib/owner-context";
import { sendContactEmail } from "@/lib/contact/mail";
import { SITE_URL } from "@/lib/site-url";
import { agentError, agentRefPattern, inviteTokenPattern, validMarkup } from "./model";

type Invitation = { id: string; email: string; business: string; token: string };

function refreshOwner(id: string) {
  revalidatePath("/owner/agents");
  revalidatePath(`/owner/agents/${id}`);
}

async function deliver(invite: Invitation) {
  const url = new URL("/agent/accept", SITE_URL);
  url.searchParams.set("token", invite.token);
  refreshOwner(invite.id);
  const result = await sendContactEmail({
    to: invite.email,
    subject: "Your Kuyog Bohol agent invitation",
    text: `${invite.business} invited you to share their vehicles as an agent. Use this email to accept within 7 days.\n\n${url.href}`,
    idempotencyKey: `agent-invite/${createHash("sha256").update(invite.token).digest("hex")}`,
  });
  return result.accepted ? { message: "Invitation sent." }
    : { error: "Invitation saved. Open the agent’s details to resend the email." };
}

export async function inviteAgent(name: string, email: string, cap: number | null) {
  if (typeof name !== "string" || typeof email !== "string" || name.length > 100 || email.length > 254 || (cap !== null && !validMarkup(cap))) {
    return { error: agentError("AGENT_INVALID_DETAILS") };
  }
  const { supabase } = await getOwnerContext();
  const { data, error } = await supabase.rpc("owner_invite_agent", { p_name: name, p_email: email, p_cap: cap });
  return error || !data ? { error: agentError(error?.message) } : deliver(data as Invitation);
}

export async function resendAgent(id: string) {
  if (!agentRefPattern.test(id)) return { error: agentError("AGENT_NOT_ALLOWED") };
  const { supabase } = await getOwnerContext();
  const { data, error } = await supabase.rpc("owner_resend_agent_invite", { p_agent: id });
  return error || !data ? { error: agentError(error?.message) } : deliver(data as Invitation);
}

export async function removeAgent(id: string) {
  if (!agentRefPattern.test(id)) return { error: agentError("AGENT_NOT_ALLOWED") };
  const { supabase } = await getOwnerContext();
  const { error } = await supabase.rpc("owner_remove_agent", { p_agent: id });
  if (error) return { error: agentError(error.message) };
  refreshOwner(id);
  return { message: "Agent access removed." };
}

export async function setAgentCap(id: string, cap: number | null) {
  if (!agentRefPattern.test(id) || (cap !== null && !validMarkup(cap))) return { error: agentError("AGENT_INVALID_DETAILS") };
  const { supabase } = await getOwnerContext();
  const { error } = await supabase.rpc("owner_set_agent_cap", { p_agent: id, p_cap: cap });
  if (error) return { error: agentError(error.message) };
  refreshOwner(id);
  return { message: "Markup cap saved." };
}

export async function markAgentPaid(id: string, bookings: string[]) {
  if (!agentRefPattern.test(id) || !Array.isArray(bookings) || !bookings.length || bookings.some(booking => !agentRefPattern.test(booking))) {
    return { error: agentError("AGENT_BOOKING_NOT_OWED") };
  }
  const { supabase } = await getOwnerContext();
  const { error } = await supabase.rpc("owner_mark_agent_paid", { p_booking_ids: bookings });
  if (error) return { error: agentError(error.message) };
  refreshOwner(id);
  return { message: "Marked as paid." };
}

export async function acceptAgent(token: string) {
  if (!inviteTokenPattern.test(token)) return { error: agentError("AGENT_INVITE_INVALID") };
  const db = await createClient();
  const { data: id, error } = await db.rpc("agent_accept_invite", { p_token: token });
  if (error || typeof id !== "string") return { error: agentError(error?.message) };
  refreshOwner(id);
  redirect("/agent");
}

export async function saveAgentMarkup(car: string, mode: string, markup: number) {
  if (!agentRefPattern.test(car) || !["self_drive","with_driver"].includes(mode) || !validMarkup(markup)) {
    return { error: agentError("AGENT_MARKUP_LIMIT") };
  }
  const db = await createClient();
  const { error } = await db.rpc("agent_set_markup", { p_car: car, p_mode: mode, p_markup: markup });
  if (error) return { error: agentError(error.message) };
  revalidatePath("/agent");
  revalidatePath("/agent/vehicles");
  revalidatePath(`/agent/vehicles/${car}`);
  return { message: "Markup saved." };
}
