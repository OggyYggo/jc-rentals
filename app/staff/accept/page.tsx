import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { pickupTokenPattern } from "@/lib/pickup/model";
import { staffAbilities, staffError } from "@/lib/staff/content";
import { AuthForm } from "@/components/customer/auth-form";
import { InviteReady } from "@/components/auth/shared";
import { StaffRules, staffAction, staffCard } from "@/components/staff/shared";
import { AcceptStaffButton } from "@/components/staff/accept-button";
import { StaffLoadError } from "@/components/staff/load-error";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const instant = false;
export const metadata = { title: "Handover staff invitation" };

type Preview = { display_name: string; email: string; business: string };

export default async function StaffAcceptPage({ searchParams }: PageProps<"/staff/accept">) {
  const { token, mode, auth } = await searchParams;
  const valid = typeof token === "string" && pickupTokenPattern.test(token);
  let invite: Preview | null = null;
  let email: string | undefined;
  let failed = false;
  if (valid && isSupabaseConfigured()) {
    const db = await createClient();
    const [preview, current] = await Promise.all([db.rpc("staff_invite_preview",{ p_token:token }),db.auth.getUser()]);
    invite = preview.data as Preview | null;
    email = current.data.user?.email;
    failed = Boolean(preview.error);
  }
  if (failed) return <main className="mx-auto max-w-lg p-4"><StaffLoadError message="Could not check this invitation." /></main>;
  if (!invite || !valid) return <main className="mx-auto max-w-lg p-4">
    <section className={`${staffCard} space-y-3`}><h1 className="font-heading text-xl font-bold">Invitation unavailable</h1>
      <p>{staffError("STAFF_INVITE_INVALID")}</p><Link href="/contact" className={staffAction}>Contact support</Link>
    </section>
  </main>;
  const path = `/staff/accept?token=${token}`;
  const correct = email?.toLowerCase() === invite.email;
  const authMode = mode === "login" ? "login" : "signup";
  return <main className="mx-auto max-w-lg space-y-4 p-4 font-body text-[#0F2342]">
    {correct && <InviteReady name={invite.display_name} business={invite.business}>
      <StaffRules items={staffAbilities.slice(0,3)} />
      <AcceptStaffButton token={token} />
    </InviteReady>}
    {!correct && <AuthForm key={authMode} mode={authMode} configured next={path}
      authNotice={auth === "wrong" || email ? "wrong" : typeof auth === "string" ? auth : undefined}
      invitedAccount={{ email: invite.email, name: invite.display_name, business: invite.business, kind: "staff" }} />}
  </main>;
}
