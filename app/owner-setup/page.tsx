import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CircleHelp, ShieldCheck } from "lucide-react";
import { ListingStatus } from "@/components/onboarding/listing-status";
import type { OwnerListingStatus } from "@/lib/onboarding/listing";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const metadata = { title: "Owner setup", robots: { index: false, follow: false } };

async function OwnerSetupStatus() {
  if (!isSupabaseConfigured()) return null;
  await connection();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "owner") return null;
  const { data } = await db.rpc("owner_listing_status").maybeSingle<OwnerListingStatus>();
  return <div className="mt-4">
    {data?.reason === "inactive" && <ListingStatus issues={[{ kind: "inactive" }]} />}
    <Link href="/owner/profile" className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-[#0A47B1] focus-visible:outline-2">View profile</Link>
  </div>;
}

export default function OwnerSetupPage() {
  return <main className="flex min-h-screen items-center justify-center bg-[#f4f7fc] px-5 py-12">
    <div className="max-w-xl rounded-2xl border border-[#e3e8ef] bg-white p-7 shadow-sm">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf2ff] text-[#2457d6]"><CircleHelp size={20} aria-hidden /></span>
      <h1 className="mt-4 text-xl font-semibold text-[#26364e]">Owner access is unavailable</h1>
      <p className="mt-2 text-sm leading-6 text-[#5B6F89]">An administrator needs to set up and activate your rental business before you can open the dashboard.</p>
      <div className="mt-5 flex gap-2 rounded-xl bg-[#f6f8fc] p-3.5 text-[13px] leading-5 text-[#5B6F89]">
        <ShieldCheck size={15} aria-hidden className="mt-0.5 shrink-0 text-[#5374c6]" />Owners cannot grant themselves dashboard access.
      </div>
      <Suspense fallback={null}><OwnerSetupStatus /></Suspense>
      <Link href="/" className="mt-3 inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-[#0A47B1] hover:underline focus-visible:outline-2">Return to Kuyog Bohol</Link>
    </div>
  </main>;
}
