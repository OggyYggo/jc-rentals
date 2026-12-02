import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { dashboardAction, dashboardCard } from "@/components/customer/trip-card";
import { getCustomerProfile } from "@/lib/customer-profile";

export const instant = false;
export const metadata: Metadata = { title: "Welcome" };

export default async function CustomerWelcomePage() {
  const profile = await getCustomerProfile({ partial: true });
  const firstName = profile.fullName.trim().split(/\s+/)[0];
  return <section className="mx-auto flex max-w-lg flex-col gap-4 font-body text-[#0F2342] max-md:min-h-[calc(100svh-9.5rem-env(safe-area-inset-bottom))]">
    <header>
      <p className="flex items-center gap-2 text-sm font-semibold text-[#12703A]"><CircleCheck aria-hidden size={19} />Account created</p>
      <h1 className="mt-2 break-words font-heading text-3xl font-bold">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
      <p className="mt-2 text-sm text-[#5B6F89]">You can book now. There is nothing to upload.</p>
    </header>
    <section className={`${dashboardCard} p-4`}>
      <h2 className="font-heading font-bold">At pickup, bring</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-[#5B6F89]">
        <li>Your original driver license (self-drive only)</li>
        <li>One valid ID</li>
      </ul>
      <p className="mt-3 text-sm text-[#5B6F89]">The owner checks your documents when you meet.</p>
    </section>
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-auto bg-[#F3F9FF] py-2 md:bottom-0">
      <Link href="/cars" className={dashboardAction}>Browse rentals</Link>
    </div>
  </section>;
}
