import type { SupabaseClient } from "@supabase/supabase-js";

export function normalizeMobile(value: string) {
  const digits = value.replace(/[\s()-]/g, "");
  // The sheet also displays +63 for callers typing just the national number.
  const phone = digits.startsWith("9") ? "+63" + digits : digits;
  return /^(?:\+63|63|0)9\d{9}$/.test(phone) ? phone : null;
}

export function needsMobile(profile: { role: string; phone: string | null } | null) {
  return profile?.role === "customer" && !profile.phone?.trim();
}

// Staff and agents can also have the customer profile role.
export async function phonePromptUser(
  db: SupabaseClient,
  userId: string,
  profile: { role: string; phone: string | null } | null,
  staff?: boolean,
) {
  if (!needsMobile(profile) || staff) return null;
  const [agents, membership] = await Promise.all([
    db.rpc("agent_memberships"),
    staff === false ? null : db.from("owner_staff").select("id").eq("profile_id", userId).limit(1),
  ]);
  if (agents.error || agents.data?.length || membership?.error || membership?.data?.length) return null;
  return userId;
}
