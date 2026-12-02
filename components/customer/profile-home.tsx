import Link from "next/link";
import { CarFront, ChevronRight, CircleHelp, ContactRound, IdCard, LogOut, ScanLine, Star, UserRound, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/loading/ErrorState";
import { SignOutForm } from "@/components/notifications/sign-out-form";

const rowClass = "flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left text-[#0F2342] hover:bg-[#F3F9FF] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0A47B1]";
const tile = "grid size-[38px] shrink-0 place-items-center rounded-xl bg-[#EAF4FF] text-[#0A3D91]";
const card = "gap-0 rounded-2xl border border-[#E3EEF9] bg-white py-0 ring-0";

export function ProfileHome({ name, email, joinedAt, hasLicense, hasId, selfieStatus, profileUnavailable, tripsToRate, handoverStaff }: {
  name: string; email?: string; joinedAt?: string; hasLicense: boolean; hasId: boolean;
  selfieStatus?: string; profileUnavailable: boolean; tripsToRate: number | null; handoverStaff?: boolean;
}) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join("").toLocaleUpperCase();
  const memberSince = joinedAt && Number.isFinite(Date.parse(joinedAt))
    ? new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "Asia/Manila" }).format(new Date(joinedAt)) : null;
  const hasDocuments = hasLicense || hasId || Boolean(selfieStatus && selfieStatus !== "none");
  const menu = [
    { label: "Personal details", href: "/account/profile?section=details", icon: ContactRound },
    ...(hasDocuments ? [{ label: "Saved documents", href: "/account/profile?section=documents", icon: IdCard }] : []),
    { label: "Password", description: "Add or change a password", href: "/account/profile/password", icon: UserRound },
    { label: "Messages", description: "Talk with rental owners about your bookings", href: "/account/messages", icon: MessageCircle },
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
      </div>
    </Card>

    {profileUnavailable && <ErrorState variant="connection" message="Couldn’t load your profile details."/>}
    <nav aria-label="Profile menu">
      <Card className={card}><ul className="divide-y divide-[#EEF4FB]">
        {menu.map(({ label, description, href, icon: Icon, badge }) => <li key={href}>
          <Link href={href} className={rowClass}>
            <span className={tile}><Icon size={19} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span>{description && <span className="text-[13px] text-[#5B6F89]">{description}</span>}</span>
            {badge && <span className="rounded-full bg-[#FFF2D6] px-2 py-1 text-[13px] font-semibold text-[#8A5A00]">{badge}</span>}
            <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-[#5B6F89]" />
          </Link>
        </li>)}
      </ul></Card>
    </nav>

    <Card className={card}><SignOutForm><Button type="submit" variant="ghost" className={`${rowClass} justify-start rounded-none text-sm font-semibold text-[#A12A2A]`}><span className={tile}><LogOut size={19} aria-hidden="true" /></span>Sign out</Button></SignOutForm></Card>
  </div>;
}
