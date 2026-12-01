import Link from "next/link";
import { connection } from "next/server";
import { AuthForm } from "@/components/customer/auth-form";
import { StaffLoadError } from "@/components/staff/load-error";
import { staffAction, staffCard } from "@/components/staff/shared";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { agentError, inviteTokenPattern } from "@/lib/agents/model";
import { acceptAgent } from "@/lib/agents/actions";
import { AcceptAgentForm } from "@/components/agents/accept-form";

export const instant = false;
export const metadata = { title: "Agent invitation", robots: { index: false, follow: false }, referrer: "strict-origin" };

type Invite = { name: string; email: string; business: string };

export default async function AgentAccept({ searchParams }: { searchParams: Promise<{ token?: string | string[]; mode?: string }> }) {
  const { token,mode } = await searchParams;
  const validToken = typeof token === "string" && inviteTokenPattern.test(token) ? token : null;
  let invite: Invite | null = null;
  let email: string | undefined;
  if (validToken && isSupabaseConfigured()) {
    await connection();
    const db = await createClient();
    const [preview,current] = await Promise.all([db.rpc("agent_invite_preview",{p_token:validToken}),db.auth.getUser()]);
    if (preview.error) return <main className="mx-auto max-w-lg p-4"><StaffLoadError message="Could not check this invitation." /></main>;
    invite = preview.data as Invite | null;
    email = current.data.user?.email?.toLowerCase();
  }
  if (!invite || !validToken) return <main className="mx-auto max-w-lg p-4">
    <section className={`${staffCard} space-y-3`}><h1 className="font-heading text-xl font-bold">Invitation unavailable</h1>
      <p>{agentError("AGENT_INVITE_INVALID")}</p><Link href="/contact" className={staffAction}>Contact support</Link></section>
  </main>;
  const path = `/agent/accept?token=${validToken}`;
  const correct = email === invite.email;
  return <main className="mx-auto max-w-lg space-y-4 p-4 font-body text-[#0F2342]">
    <section className={`${staffCard} space-y-3`}>
      <h1 className="break-words font-heading text-2xl font-bold">{invite.business} invited you</h1>
      <p>Share their vehicles, set your own markup and track your earnings.</p>
      {correct && <AcceptAgentForm action={acceptAgent.bind(null,validToken)} />}
    </section>
    {!correct && <AuthForm key={mode} mode={mode === "login" ? "login" : "signup"} configured next={path} invitedAccount={{ email:invite.email,name:invite.name }} />}
  </main>;
}
