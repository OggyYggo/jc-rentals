"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "@/lib/admin-context";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/site-url";
import { sendCustomerInvite } from "@/lib/customer-invite-mail";
import { inviteId, inviteInput, type InviteChannel, type InviteResult } from "@/lib/customer-invites";

const customersPath = "/admin/customers";
type Reservation = {
  kind: "reserved"; id: string; attempt: string; email: string; name: string; phone: string | null; channel: InviteChannel;
};

async function manage(operation: "create" | "resend" | "cancel", fields: Record<string, string | null>): Promise<InviteResult> {
  const { supabase, profile, user } = await getAdminContext();
  const admin = createAdminClient();
  if (!admin && operation !== "cancel") return { kind: "error", error: "Invitations are temporarily unavailable." };

  const response = await supabase.rpc("manage_customer_invite", { p_operation: operation, ...fields });
  if (response.error) return { kind: "error", error: "Couldn’t update invitations. Check your connection and try again." };
  const result = response.data as Reservation | InviteResult | { kind: "busy" | "rate_limit" | "closed" | "invalid" };
  switch (result.kind) {
    case "pending": case "customer": case "other_account": return result;
    case "cancelled": revalidatePath(customersPath); return result;
    case "rate_limit": return { kind: "error", error: "Try again later." };
    case "busy": return { kind: "error", error: "An invitation is being prepared. Try again shortly." };
    case "closed": return { kind: "error", error: "This invitation is no longer pending." };
    case "reserved": break;
    default: return { kind: "error", error: "Check the invitation details and try again." };
  }
  if (!admin) return { kind: "error", error: "Invitations are temporarily unavailable." };

  let registered = false;
  try {
    const url = new URL("/auth/confirm", SITE_URL);
    url.searchParams.set("type", "invite");
    url.searchParams.set("customer_invite", result.id);
    const { data, error } = await admin.auth.admin.generateLink({
      type: "invite", email: result.email,
      options: { redirectTo: url.href, data: { full_name: result.name, customer_invite_id: result.id } },
    });
    if (error || !data.properties.hashed_token || data.user.user_metadata.customer_invite_id !== result.id) {
      return { kind: "error", error: "Couldn’t create the invitation. Try again.", id: result.id };
    }
    const { data: finished } = await admin.rpc("finish_customer_invite_delivery", {
      p_id: result.id, p_attempt: result.attempt, p_channel: result.channel, p_generated: true,
    });
    if (!finished) return { kind: "error", error: "Couldn’t create the invitation. Try again.", id: result.id };
    registered = true;
    // Fragments stay out of HTTP URLs and request logs.
    url.hash = new URLSearchParams({ token_hash: data.properties.hashed_token }).toString();
    if (result.channel === "link") return { kind: "link", name: result.name, email: result.email, link: url.href };
    const mail = await sendCustomerInvite(result.email, result.name, url.href, result.attempt);
    if (!mail.accepted) return { kind: "error", error: "We couldn’t send the email. Try again or copy the link instead.", id: result.id };
    return { kind: "sent", name: result.name, email: result.email, sentBy: profile.full_name || user.email || "Administrator" };
  } catch {
    return { kind: "error", error: "Couldn’t deliver the invitation. Try again.", id: result.id };
  } finally {
    if (!registered) await admin.rpc("finish_customer_invite_delivery", {
      p_id: result.id, p_attempt: result.attempt, p_channel: result.channel, p_generated: false,
    });
    revalidatePath(customersPath);
  }
}

export async function createCustomerInvite(input: unknown): Promise<InviteResult> {
  const parsed = inviteInput.safeParse(input);
  if (!parsed.success) return { kind: "error", error: parsed.error.issues[0].message };
  const { name, email, phone, channel } = parsed.data;
  return manage("create", { p_email: email, p_name: name, p_phone: phone, p_channel: channel });
}

export async function resendCustomerInvite(id: string, channel?: InviteChannel): Promise<InviteResult> {
  if (!inviteId.safeParse(id).success || (channel && channel !== "email" && channel !== "link")) return { kind: "error", error: "Invalid invitation." };
  return manage("resend", { p_id: id, p_channel: channel ?? null });
}

export async function cancelCustomerInvite(id: string): Promise<InviteResult> {
  if (!inviteId.safeParse(id).success) return { kind: "error", error: "Invalid invitation." };
  return manage("cancel", { p_id: id });
}
