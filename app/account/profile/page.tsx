import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, IdCard } from "lucide-react";
import { ProfileHub } from "@/components/customer/profile-hub";
import { ErrorState } from "@/components/loading/ErrorState";
import { ProfileEditor } from "@/components/customer/profile-editor";
import { SupabaseSetupNotice } from "@/components/customer/setup-notice";
import { getCustomerProfile } from "@/lib/customer-profile";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const instant = false;

function SavedDocuments({ hasLicense, hasId, selfie }: { hasLicense: boolean; hasId: boolean; selfie: boolean }) {
  const rows = [["Driver license", hasLicense], ["Valid ID", hasId], ["Selfie with ID", selfie]].filter(([, present]) => present);
  return <section className="space-y-4 font-body text-[#0F2342]">
    <h1 className="font-heading text-[24px] font-bold">Saved documents</h1>
    <p className="text-sm text-[#5B6F89]">These are older documents saved to your account.</p>
    {rows.length ? <ul className="divide-y divide-[#E3EEF9] rounded-2xl border border-[#D6E6F7] bg-white px-4">
      {rows.map(([label]) => <li key={String(label)} className="flex min-h-14 items-center gap-3 text-sm font-semibold"><IdCard size={18} className="text-[#0A47B1]" aria-hidden="true"/>{label}<span className="ml-auto text-[13px] font-medium text-[#5B6F89]">Saved</span></li>)}
    </ul> : <p className="rounded-xl border border-[#D6E6F7] bg-white p-4 text-sm">No saved documents.</p>}
  </section>;
}

export default async function CustomerProfilePage({ searchParams }: { searchParams: Promise<{ section?: string | string[] }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;
  const { section } = await searchParams;
  const selected = typeof section === "string" ? section : "";
  const { db, user, profileUnavailable, ...profile } = await getCustomerProfile({ partial: selected !== "details" });
  const selfie = selected === "documents"
    ? await db.from("customer_selfies").select("status").eq("customer_id", user.id).maybeSingle()
    : null;
  const editor = { userId: user.id, ...profile };
  const home = <ProfileHub db={db} userId={user.id} name={profile.fullName} email={user.email} joinedAt={user.created_at}
    hasLicense={profile.hasLicense} hasId={profile.hasId} profileUnavailable={profileUnavailable}/>;
  const detailView = selected === "details" ? <ProfileEditor {...editor}/> : null;
  const documentView = selected === "documents" ? <SavedDocuments hasLicense={profile.hasLicense} hasId={profile.hasId} selfie={Boolean(selfie?.data?.status && selfie.data.status !== "none")}/> : null;
  const back = (content: ReactNode) => <><Link data-page-parent href="/account/profile" className="mb-2 inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-semibold text-[#0A3D91] hover:underline focus-visible:outline-2 focus-visible:outline-[#0A47B1]"><ChevronLeft size={17} aria-hidden="true"/>Back to profile</Link>{content}</>;
  return <>
    <div className="hidden md:block">{selected === "details" ? profileUnavailable ? <ErrorState variant="connection" message="Couldn’t load your profile."/> : detailView : selected === "documents" ? documentView : home}</div>
    <div className="md:hidden">{selected === "details" ? back(detailView) : selected === "documents" ? back(documentView) : home}</div>
  </>;
}
