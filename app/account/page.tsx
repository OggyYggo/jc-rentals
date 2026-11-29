import { Suspense } from "react";
import { DesktopAccountRedirect } from "@/components/customer/desktop-account-redirect";
import { DashboardHome } from "@/components/customer/dashboard-home";
import { DashboardSkeleton } from "@/components/customer/dashboard-skeleton";
import { SupabaseSetupNotice } from "@/components/customer/setup-notice";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const instant = false;

export default function AccountPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;
  return <>
    <DesktopAccountRedirect />
    <div className="md:hidden"><Suspense fallback={<DashboardSkeleton label="Loading your dashboard"/>}><DashboardHome/></Suspense></div>
  </>;
}
