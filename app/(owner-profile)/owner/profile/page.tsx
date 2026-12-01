import Link from "next/link";
import { ChevronRight, ContactRound, KeyRound, LogOut, Mail } from "lucide-react";
import { SignOutForm } from "@/components/notifications/sign-out-form";
import { ownerInitials, formatPeso } from "@/components/owner/ui";
import { OwnerProfileLanguage } from "@/components/owner/profile-language";
import { ErrorState } from "@/components/loading/ErrorState";
import { getOwnerProfile } from "./data";
import { ProfileBack, profileCard, profileFocus } from "./ui";

export const instant = false;

export default async function OwnerProfilePage() {
  const { user, profile, owner } = await getOwnerProfile();
  const name = owner?.business_name || profile.full_name || "Owner";
  const rows = [
    { label: "Your details", href: "/owner/profile/details", Icon: ContactRound },
    { label: "Password", href: "/owner/profile/password", Icon: KeyRound },
    { label: "Email code", href: "/login?method=code&next=/owner/profile", Icon: Mail },
  ];
  return <div className="space-y-3">
    <ProfileBack home />
    <header className={profileCard}>
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-[#EAF4FF] font-bold text-[#0A47B1]">{ownerInitials(name)}</span>
        <div className="min-w-0">
          <h1 className="break-words font-heading text-2xl font-bold">{name}</h1>
          <p className="break-all text-sm text-[#5B6F89]">{user.email}</p>
        </div>
      </div>
      {owner?.has_business && <ul className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
        <li className={`rounded-full px-2.5 py-1 ${owner.qr_status === "verified" ? "bg-[#E3F7EA] text-[#12703A]" : "bg-[#FFF2D6] text-[#8A5A00]"}`}>
          {owner.qr_status === "verified" ? "Payment QR verified" : owner.qr_status === "review" ? "Payment QR under review" : "Add payment QR"}
        </li>
        {owner.plan_name && <li className="rounded-full bg-[#EAF4FF] px-2.5 py-1">Plan: {owner.plan_name}</li>}
        {owner.fee_mode === "credits" && owner.available !== null && <li className="rounded-full bg-[#EAF4FF] px-2.5 py-1">Credits {formatPeso(Number(owner.available))}</li>}
      </ul>}
    </header>
    {!owner && <ErrorState variant="connection" message="Couldn’t load your owner profile details." />}
    <nav aria-label="Profile menu" className="divide-y divide-[#E3EEF9] rounded-2xl border border-[#D6E6F7] bg-white">
      {rows.map(({ href, label, Icon }) => <Link key={href} href={href} className={`flex min-h-14 items-center gap-3 rounded-lg px-4 text-sm font-semibold ${profileFocus}`}>
        <Icon size={18} aria-hidden className="text-[#0A47B1]" />{label}<ChevronRight size={17} aria-hidden className="ml-auto" />
      </Link>)}
      <OwnerProfileLanguage />
      <SignOutForm><button className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-4 text-sm font-semibold text-[#A12A2A] ${profileFocus}`}><LogOut size={18} aria-hidden />Sign out</button></SignOutForm>
    </nav>
  </div>;
}
