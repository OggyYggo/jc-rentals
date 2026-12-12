import { MobileNumberProvider } from "@/components/customer/mobile-number";
import { phonePromptUser } from "@/lib/customer-phone";
import { DashboardNavigation } from "@/components/customer/dashboard-navigation";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AccountShell } from "@/components/customer/account-shell";
import { SupabaseSetupNotice } from "@/components/customer/setup-notice";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { hasStaffMembership } from "@/lib/staff/context";

async function CustomerAccountContent({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) return <main className="min-h-[calc(100vh-68px)] bg-[#f5f7fb] px-5 py-16"><SupabaseSetupNotice /></main>;
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role,phone").eq("id", user.id).maybeSingle();
  if (profile?.role === "admin") redirect("/admin");
  if (profile?.role === "owner") redirect("/owner");
  if (user.user_metadata.customer_invite_id) {
    const { data: setup } = await supabase.rpc("customer_invite_setup");
    if (setup && !setup.completed) redirect("/auth/invite-password");
  }
  const staff = await hasStaffMembership(supabase,user.id);
  const promptUser = await phonePromptUser(supabase,user.id,profile,staff);
  return <><MobileNumberProvider userId={promptUser}><AccountShell userId={user.id} email={user.email ?? "Customer account"} handoverStaff={staff}>{children}</AccountShell></MobileNumberProvider><DashboardNavigation userId={user.id}/></>;
}

function AccountLoading() {
  return <main className="min-h-[calc(100vh-68px)] bg-[#f5f7fb] px-5 py-10"><div className="mx-auto max-w-6xl"><div className="mb-6 h-8 w-52 animate-pulse rounded bg-white"/><div className="h-80 animate-pulse rounded-2xl border border-[#e3e8ef] bg-white"/></div></main>;
}

export const metadata = { robots: { index: false, follow: false } };

export default function CustomerAccountLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AccountLoading/>}><CustomerAccountContent>{children}</CustomerAccountContent></Suspense>;
}
