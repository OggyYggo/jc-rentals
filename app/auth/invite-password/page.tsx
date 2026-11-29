import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { CreateInvitedPassword } from "@/components/auth/customer-invite-setup";

export const instant = false;

export const metadata: Metadata = { title: "Set up your account", robots: { index: false, follow: false } };

export default function InvitePasswordPage() {
  return <Suspense fallback={<p role="status" className="mx-auto max-w-md p-5 text-sm">Loading account setup…</p>}><InvitePasswordContent/></Suspense>;
}

async function InvitePasswordContent() {
  await connection();
  if (!isSupabaseConfigured()) redirect("/auth/invite-expired");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/invite-expired");
  const { data } = await supabase.rpc("customer_invite_setup");
  if (!data || data.pending) redirect("/auth/invite-expired");
  if (data.completed) redirect("/account/welcome");
  return <CreateInvitedPassword name={data.name} email={data.email}/>;
}
