import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DesktopAccountRedirect } from "@/components/customer/desktop-account-redirect";
import { DashboardHome } from "@/components/customer/dashboard-home";
import { DashboardSkeleton } from "@/components/customer/dashboard-skeleton";
import { SupabaseSetupNotice } from "@/components/customer/setup-notice";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const instant = false;

async function AccountDestination() {
  const supabase = await createClient();
  const { data: memberships } = await supabase.rpc("agent_memberships");
  if (memberships?.[0]?.active) redirect("/agent");

  return <>
    <DesktopAccountRedirect />
    <div className="md:hidden"><DashboardHome /></div>
  </>;
}

export default function AccountPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;
  return <Suspense fallback={<DashboardSkeleton label="Loading your dashboard" />}><AccountDestination /></Suspense>;
}
