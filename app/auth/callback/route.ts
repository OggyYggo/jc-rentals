import { NextResponse, type NextRequest } from "next/server";
import { accountReturnPath, googleNextCookie, googleOwnerCookie, pickupReturnPath } from "@/lib/auth/google-redirect";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { agentAcceptPath } from "@/lib/agents/model";
import { staffAcceptPath } from "@/lib/staff/content";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const intent = request.cookies.get(googleNextCookie)?.value;
  const invite = staffAcceptPath(intent) ?? agentAcceptPath(intent);
  const ownerUserId = intent === "/owner/welcome" ? request.cookies.get(googleOwnerCookie)?.value : undefined;

  function returnTo(path: string, clearHash = false) {
    const target = new URL(path, request.url);
    // An explicit fragment prevents browsers from carrying over OAuth error details.
    if (clearHash) target.hash = "#";
    const response = NextResponse.redirect(target);
    response.cookies.set(googleNextCookie, "", { path: "/auth/callback", maxAge: 0 });
    response.cookies.set(googleOwnerCookie, "", { path: "/auth/callback", maxAge: 0 });
    return response;
  }

  if (params.get("error") === "access_denied") return returnTo(invite ? `${invite}&auth=auth_cancelled` : ownerUserId ? "/owner/welcome" : "/login?error=auth_cancelled", true);
  if (!isSupabaseConfigured()) return returnTo("/login", true);

  const code = params.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (invite || ownerUserId) {
        const { data: { user } } = await supabase.auth.getUser();
        if (invite) {
          const token = new URL(invite, request.url).searchParams.get("token")!;
          const { data: preview } = await supabase.rpc(agentAcceptPath(invite) ? "agent_invite_preview" : "staff_invite_preview", { p_token: token });
          const expected = (preview as { email?: string } | null)?.email;
          if (expected && user?.email?.toLowerCase() !== expected.toLowerCase()) {
            await supabase.auth.signOut({ scope: "local" });
            return returnTo(`${invite}&auth=wrong`, true);
          }
          return returnTo(invite, true);
        }
        if (user?.id === ownerUserId) return returnTo("/owner", true);
        await supabase.auth.signOut({ scope: "local" });
        return returnTo("/login?error=wrong_owner", true);
      }
      const legacyInvite = staffAcceptPath(params.get("next")) ?? agentAcceptPath(params.get("next"));
      if (legacyInvite) return returnTo(legacyInvite);
      const pickup = pickupReturnPath(params.get("next") ?? request.cookies.get(googleNextCookie)?.value);
      if (pickup) return returnTo(pickup);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (profile?.role === "owner") return returnTo("/owner");
        if (profile?.role === "admin") return returnTo("/admin");
        if (accountReturnPath(params.get("next") ?? request.cookies.get(googleNextCookie)?.value) === "/account") {
          const { data: agents } = await supabase.rpc("agent_memberships");
          if (agents?.[0]?.active) return returnTo("/agent");
        }
      }
      if (params.get("next") === "/account/welcome") return returnTo("/account/welcome");
      return returnTo(accountReturnPath(params.get("next") ?? request.cookies.get(googleNextCookie)?.value));
    }
  }
  return returnTo(invite ? `${invite}&auth=auth` : "/login?error=auth", true);
}
