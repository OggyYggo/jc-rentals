"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { inviteId } from "@/lib/customer-invites";
import { passwordRules, validatePassword } from "@/lib/auth/password-policy";

export async function verifyCustomerInvitation(id: string, token: string) {
  if (!inviteId.safeParse(id).success || !/^(?:[a-f0-9]{56}|[a-f0-9]{64})$/i.test(token)) redirect("/auth/invite-expired");
  const admin = createAdminClient();
  if (!admin) return { error: "We couldn’t open the invitation. Try again shortly." };
  const { data: invite, error: lookupError } = await admin.from("customer_invites").select("auth_user_id,expires_at")
    .eq("id", id).is("accepted_at", null).is("cancelled_at", null).maybeSingle();
  if (lookupError) return { error: "We couldn’t open the invitation. Try again shortly." };
  if (!invite?.auth_user_id || Date.parse(invite.expires_at) <= Date.now()) redirect("/auth/invite-expired");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: token, type: "invite" });
  // A retry after OTP verification can finish with the verified session if the
  // previous acceptance write failed. The pending record is checked above.
  const verified = error ? (await supabase.auth.getUser()).data.user : data.user;
  if (error && verified?.id !== invite.auth_user_id) {
    if (error.status === 0 || (error.status ?? 0) >= 500) return { error: "We couldn’t open the invitation. Try again shortly." };
    redirect("/auth/invite-expired");
  }
  if (verified?.id !== invite.auth_user_id) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/auth/invite-expired");
  }
  const { data: accepted, error: acceptError } = await supabase.rpc("accept_customer_invite", { p_id: id });
  if (acceptError) return { error: "We couldn’t finish opening the invitation. Try again shortly." };
  if (!accepted) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/auth/invite-expired");
  }
  redirect("/auth/invite-password");
}

export async function finishCustomerSetup(password: string, agreed: boolean) {
  if (agreed !== true) return { error: "Accept the Terms and Privacy notice to continue." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/invite-expired");
  const { data: setup, error } = await supabase.rpc("customer_invite_setup");
  if (error || !setup || setup.pending) redirect("/auth/invite-expired");
  if (setup.completed) redirect("/account/welcome");
  if (typeof password !== "string") return { error: "Enter a password." };
  const failures = validatePassword(password, { email: setup.email, fullName: setup.name });
  if (failures.length) return { error: passwordRules[failures[0]] };
  const admin = createAdminClient();
  if (!admin) return { error: "Account setup is temporarily unavailable. Try again shortly." };
  const updated = await supabase.auth.updateUser({ password });
  if (updated.error) return { error: "We couldn’t save your password. Check your connection and try again." };
  const completed = await admin.rpc("complete_customer_invite_setup", { p_user: user.id });
  if (completed.error || !completed.data) return { error: "We couldn’t finish setup. Try again." };
  redirect("/account/welcome");
}
