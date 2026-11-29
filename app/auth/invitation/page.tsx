import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteId } from "@/lib/customer-invites";
import { OpenCustomerInvite } from "@/components/auth/customer-invite-setup";

export const instant = false;

export const metadata: Metadata = { title: "Open invitation", robots: { index: false, follow: false } };

export default function InvitationPage(props: { searchParams: Promise<{ invite?: string }> }) {
  return <Suspense fallback={<p role="status" className="mx-auto max-w-md p-5 text-sm">Loading invitation…</p>}><InvitationContent {...props}/></Suspense>;
}

async function InvitationContent({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  await connection();
  const result = inviteId.safeParse((await searchParams).invite);
  if (!result.success) redirect("/auth/invite-expired");
  const admin = createAdminClient();
  const lookup = await admin?.from("customer_invites").select("id").eq("id", result.data)
    .is("accepted_at", null).is("cancelled_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (lookup && !lookup.error && !lookup.data) redirect("/auth/invite-expired");
  return <OpenCustomerInvite id={result.data}/>;
}
