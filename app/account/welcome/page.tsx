import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, CircleCheck } from "lucide-react";
import { ErrorState } from "@/components/loading/ErrorState";
import { profileDocuments } from "@/components/customer/profile-home";
import { documentStatusStyle } from "@/components/customer/document-status";
import { dashboardAction, dashboardCard, dashboardFocus } from "@/components/customer/trip-card";
import { getCustomerProfile } from "@/lib/customer-profile";

export const instant = false;
export const metadata: Metadata = { title: "Welcome" };

const setupSteps = [
  { id: "license", title: "Add your license", button: "Start with my license" },
  { id: "valid-id", title: "Add your ID", button: "Add my ID" },
  { id: "selfie", title: "Take a selfie with your ID", button: "Take a selfie" },
];

export default async function CustomerWelcomePage() {
  const profile = await getCustomerProfile({ partial: true });
  const { data, error } = await profile.db.from("customer_selfies").select("status").eq("customer_id", profile.user.id).maybeSingle();
  if (profile.profileUnavailable) return <ErrorState variant="connection" message="Couldn’t load your verification details." />;
  const { documents } = profileDocuments({ ...profile, selfieStatus: data?.status, selfieUnavailable: Boolean(error) });
  const steps = setupSteps.map((step, index) => {
    const status: keyof typeof documentStatusStyle = documents[index] ?? "Unavailable";
    return { ...step, status, href: `/account/profile?section=documents#${step.id}` };
  });
  const next = steps.find(({ status }) => status === "Needed" || status === "Rejected");
  if (!next && steps.every(({ status }) => status === "Approved" || status === "Under review")) redirect("/account");

  const firstName = profile.fullName.trim().split(/\s+/)[0];
  return <section className="mx-auto flex max-w-lg flex-col gap-4 font-body text-[#0F2342] max-md:min-h-[calc(100svh-9.5rem-env(safe-area-inset-bottom))]">
    <header>
      <p className="flex items-center gap-2 text-sm font-semibold text-[#12703A]"><CircleCheck aria-hidden size={19} />Account created</p>
      <h1 className="mt-2 break-words font-heading text-3xl font-bold">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
      <p className="mt-2 text-sm text-[#5B6F89]">Get ready in 3 steps so you can book your first ride.</p>
    </header>
    <ol className={`${dashboardCard} divide-y divide-[#E3EEF9] px-3`}>
      {steps.map(({ title, href, status }, index) => <li key={title}>
        <Link href={href} className={`flex min-h-16 flex-wrap items-center gap-2 rounded-lg py-2 ${dashboardFocus}`}>
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-[#EAF4FF] text-[13px] font-bold text-[#0A47B1]">{index + 1}</span>
          <span className="min-w-0 flex-1 text-sm font-semibold">{title}</span>
          <span className={`rounded-full px-2 py-1 text-[13px] font-semibold ${documentStatusStyle[status]}`}>{status}</span>
          <ChevronRight size={16} aria-hidden />
        </Link>
      </li>)}
    </ol>
    <p className="text-sm text-[#5B6F89]">You can browse rentals first. You only need these to book.</p>
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-auto grid gap-2 bg-[#F3F9FF] py-2 md:bottom-0">
      {next && <Link href={next.href} className={dashboardAction}>{next.button}</Link>}
      <Link href="/cars" className={`flex min-h-11 items-center justify-center rounded-full border border-[#D6E6F7] bg-white text-sm font-semibold text-[#0A47B1] ${dashboardFocus}`}>Browse rentals</Link>
    </div>
  </section>;
}
