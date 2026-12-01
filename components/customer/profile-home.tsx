import { SignOutForm } from "@/components/notifications/sign-out-form";
import Link from "next/link";
import { CarFront, ChevronRight, CircleHelp, ContactRound, IdCard, LogOut, ShieldCheck, Star, UserRound, ScanLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/loading/ErrorState";
import { documentStatus } from "./document-status";

const rowClass = "flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left text-[#0F2342] hover:bg-[#F3F9FF] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0A47B1]";
const tile = "grid size-[38px] shrink-0 place-items-center rounded-xl bg-[#EAF4FF] text-[#0A3D91]";
const card = "gap-0 rounded-2xl border border-[#E3EEF9] bg-white py-0 ring-0";

export function ProfileHome({ name, email, joinedAt, hasLicense, hasId, verification, selfieStatus, selfieUnavailable, profileUnavailable, tripsToRate, handoverStaff }: {
  name: string; email?: string; joinedAt?: string; hasLicense: boolean; hasId: boolean;
  verification: string; selfieStatus?: string; selfieUnavailable: boolean;
  tripsToRate: number | null;
  profileUnavailable: boolean;
  handoverStaff?: boolean;
}) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join("").toLocaleUpperCase();
  const memberSince = joinedAt && Number.isFinite(Date.parse(joinedAt))
    ? new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "Asia/Manila" }).format(new Date(joinedAt)) : null;
  const documentInfo = { hasLicense, hasId, verification, selfieStatus, selfieUnavailable };
  const { bookingDocuments, missing, bookingVerified } = profileDocuments(documentInfo);
  const chip = bookingVerified ? { label: "Verified for booking", style: "bg-[#E3F7EA] text-[#12703A]" }
    : bookingDocuments.includes("Rejected") ? { label: "Needs attention", style: "bg-[#FDE8E8] text-[#A12A2A]" }
    : bookingDocuments.includes("Under review") ? { label: "Verification in progress", style: "bg-[#FFF2D6] text-[#8A5A00]" }
    : { label: "Not verified", style: "bg-[#FFF2D6] text-[#8A5A00]" };
  const menu = [
    { label: "Documents and ID", href: "/account/profile?section=documents", icon: IdCard, badge: !profileUnavailable && missing ? `${missing} missing` : undefined },
    { label: "Personal details", href: "/account/profile?section=details", icon: ContactRound },
    { label: "My reviews", href: "/account/bookings?view=reviews", icon: Star, badge: tripsToRate ? `${tripsToRate} ${tripsToRate === 1 ? "trip" : "trips"} to rate` : undefined },
    { label: "Help and contact", href: "/contact", icon: CircleHelp },
    ...(handoverStaff ? [{ label: "Handover staff", href: "/staff", icon: ScanLine }] : []),
    { label: "Browse rentals", href: "/cars", icon: CarFront },
  ];

  return <div className="space-y-4 font-body">
    <Card className={`${card} flex-row items-start gap-3 p-4`}>
      <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[#EAF4FF] text-lg font-bold text-[#0A3D91]">
        {initials || <UserRound size={23} />}
      </div>
      <div className="min-w-0">
        <h1 className="break-words font-heading text-[24px] font-bold tracking-tight text-[#0F2342]">{name || "Your profile"}</h1>
        {email && <p className="break-all text-sm text-[#5B6F89]">{email}</p>}
        {memberSince && <p className="mt-0.5 text-[13px] text-[#5B6F89]">Since {memberSince}</p>}
        {!profileUnavailable && <Badge className={`mt-2 h-auto border-0 px-2.5 py-1 text-[13px] font-semibold ${chip.style}`}>{chip.label}</Badge>}
      </div>
    </Card>

    {profileUnavailable ? <ErrorState variant="connection" message="Couldn’t load verification details."/> : <VerificationCard {...documentInfo}/>}

    <nav aria-label="Profile menu">
      <Card className={card}><ul className="divide-y divide-[#EEF4FB]">
        {menu.map(({ label, href, icon: Icon, badge }) => <li key={href}>
          <Link href={href} className={rowClass}>
            <span className={tile}><Icon size={19} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1 text-sm font-semibold">{label}</span>
            {badge && <Badge className="h-auto shrink-0 border-0 bg-[#FFF2D6] px-1.5 py-0.5 text-[13px] font-semibold text-[#8A5A00]">{badge}</Badge>}
            <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-[#5B6F89]" />
          </Link>
        </li>)}
      </ul></Card>
    </nav>

    <Card className={card}>
      <SignOutForm>
        <Button type="submit" variant="ghost" className={`${rowClass} justify-start rounded-none text-sm font-semibold text-[#A12A2A]`}><span className={tile}><LogOut size={19} aria-hidden="true" /></span>Sign out</Button>
      </SignOutForm>
    </Card>
  </div>;
}

type DocumentInfo = {
  hasLicense: boolean; hasId: boolean; verification: string;
  selfieStatus?: string; selfieUnavailable: boolean;
};

export function profileDocuments({ hasLicense, hasId, verification, selfieStatus, selfieUnavailable }: DocumentInfo) {
  const bookingDocuments = [documentStatus(hasLicense, verification), documentStatus(hasId, verification)] as const;
  const selfie = selfieUnavailable ? "Unavailable" as const : documentStatus(Boolean(selfieStatus), selfieStatus);
  const documents = [...bookingDocuments, selfie] as const;
  const approved = documents.filter(status => status === "Approved").length;
  const missing = documents.filter(status => status === "Needed").length;
  const bookingVerified = bookingDocuments.every(status => status === "Approved");
  return { bookingDocuments, selfie, documents, approved, missing, bookingVerified };
}

export function VerificationCard(info: DocumentInfo) {
  const { approved, missing, documents, bookingVerified, selfie } = profileDocuments(info);
  const { selfieUnavailable } = info;
  if (approved === 3) return null;
  return <Card className={card}>
      <Link href="/account/profile?section=documents" className="block rounded-md p-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A47B1]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-[#0F2342]"><ShieldCheck size={18} aria-hidden="true" className="text-[#0A3D91]" />Verify to book</h2>
          <span className="text-[13px] font-semibold tabular-nums text-[#0A3D91]">{approved} of 3</span>
        </div>
        <progress aria-label="Documents approved" value={approved} max={3}
          className="mt-3 block h-2 w-full overflow-hidden rounded-full bg-[#EAF4FF] accent-[#0A47B1] [&::-moz-progress-bar]:bg-[#0A47B1] [&::-webkit-progress-bar]:bg-[#EAF4FF] [&::-webkit-progress-value]:bg-[#0A47B1]" />
        <p className="mt-2 text-sm text-[#5B6F89]">{bookingVerified && selfie === "Needed" ? "Upload a selfie with your ID to complete your documents." : documents.includes("Rejected") ? "Check the review feedback and replace your documents." : missing > 0 ? "Upload your remaining documents for review." : selfieUnavailable ? "Some verification details are temporarily unavailable." : "We’ll update your progress once the review is complete."}</p>
      </Link>
    </Card>;
}
