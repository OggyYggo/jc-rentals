import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { createClient } from "@/lib/supabase/server";
import { connection } from "next/server";
import { redirect } from "next/navigation";

type ProfileSummary = {
  business_name: string | null;
  contact_phone: string | null;
  fee_mode: string | null;
  plan_name: string | null;
  available: number | null;
  qr_status: "verified" | "review" | "missing";
  has_password: boolean;
  has_business: boolean;
};

export async function getOwnerProfile() {
  if (!isSupabaseConfigured()) redirect("/owner-setup");
  await connection();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile, error }, { data: owner }] = await Promise.all([
    db.from("profiles").select("role,full_name").eq("id", user.id).maybeSingle(),
    db.rpc("owner_profile_summary").maybeSingle<ProfileSummary>(),
  ]);
  if (error) throw new Error("Could not load your profile.");
  if (profile?.role !== "owner") redirect("/account");
  return { user, profile, owner };
}
