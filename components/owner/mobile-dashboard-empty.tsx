"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarDays, CarFront, Check, ChevronRight, ClipboardList, Copy, Image, PlayCircle, QrCode, Share2, Tag, Wallet } from "lucide-react";
import { useState } from "react";
import { useOnboardingLanguage } from "@/components/onboarding/shared";
import { depositGuideHref, type qrChecklistState } from "@/lib/onboarding/checklist";
import { listingIssueCopy, mobileOwnerHomeCopy } from "@/lib/onboarding/content";
import type { ListingIssue } from "@/lib/onboarding/listing";
import { paymentPeso } from "@/lib/payment-format";
import { copyPromoText, sharePromoLink } from "@/lib/promo/share";

export type EmptyVehicle = {
  id: string;
  name: string;
  dailyRate: number | undefined;
  selfDrive: boolean;
  withDriver: boolean;
  photoCount: number;
  link: string | null;
};

type Setup = { qr: ReturnType<typeof qrChecklistState>; credits: boolean | null };
type CopyText = (typeof mobileOwnerHomeCopy)["en"];
const emptySetup: Setup = { qr: null, credits: null };
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]";
const surface = "min-w-0 rounded-2xl border border-[#D6E6F7] bg-white p-4";
const title = "font-heading text-[15px] font-bold";
const muted = "text-[13px] leading-5 text-[#5B6F89]";
const tile = "grid size-10 shrink-0 place-items-center rounded-xl bg-[#EAF4FF] text-[#0A47B1]";
const button = `flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2 text-center text-[13px] font-bold ${focus}`;

export function EmptyHero() {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  return <section lang={language} className="rounded-[20px] bg-[#0A47B1] px-[18px] py-5 text-white">
    <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[13px] font-bold">{copy.step}</span>
    <h2 className="mt-2 font-heading text-2xl font-bold leading-tight">{copy.addFirst}</h2>
    <p className="mt-2 text-[13px] leading-5 text-[#EAF4FF]">{copy.intro}</p>
    <ol className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-[#F3F9FF] p-2 text-center text-[13px] font-semibold text-[#0A3D91]">
      {[Image, Tag, Check].map((Icon, index) => <li key={copy.steps[index]} className="flex min-w-0 flex-col items-center gap-1">
        <Icon size={18} aria-hidden="true" /><span>{index + 1} {copy.steps[index]}</span>
      </li>)}
    </ol>
    <Link href="/owner/cars?new=1" className={`${button} mt-4 min-h-[54px] bg-white text-[#0A47B1] focus-visible:outline-white`}>{copy.add}</Link>
    <Link href={depositGuideHref} className={`${button} mt-1 text-white underline focus-visible:outline-white`}>
      <PlayCircle size={17} aria-hidden="true" />{copy.guide}
    </Link>
  </section>;
}

export function SetupCard({ setup }: { setup: Setup | null }) {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  const { qr, credits } = setup ?? emptySetup;
  const rows = [
    { label: copy.qr, detail: copy.qrDetail, icon: QrCode, href: "/owner/payment-settings", status: qr ?? "unknown" },
    { label: copy.credits, detail: copy.creditDetail, icon: Wallet, href: "/owner/credits/top-up", status: credits === null ? "unknown" : credits ? "done" : "todo" },
  ] as const;
  if (qr === "done" && credits === true) return null;

  return <section lang={language} className={surface}>
    <h2 className={title}>{copy.setup}</h2>
    <ul className="mt-2 divide-y divide-[#E3EEF9]">
      {rows.map(({ label, detail, icon: Icon, href, status }) => {
        const row = "flex min-h-11 items-center gap-2 rounded-md py-2";
        const content = <>
          <span className={tile}><Icon size={18} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{label}</span><span className={muted}>{detail}</span></span>
          <span className={`rounded-full px-2 py-1 text-center text-[13px] font-semibold ${status === "done" ? "bg-[#E3F7EA] text-[#12703A]" : status === "unknown" ? "bg-slate-100 text-slate-700" : "bg-[#FFF2D6] text-[#8A5A00]"}`}>{copy[status]}</span>
        </>;
        return <li key={href}>{status === "todo" ? <Link href={href} className={`${row} ${focus}`}>{content}</Link> : <div className={row}>{content}</div>}</li>;
      })}
    </ul>
  </section>;
}

function VehicleRow({ vehicle, active, copy }: { vehicle: EmptyVehicle; active: boolean; copy: CopyText }) {
  const mode = vehicle.selfDrive && vehicle.withDriver ? copy.both : vehicle.selfDrive ? copy.selfDrive : vehicle.withDriver ? copy.driver : null;
  const details = [vehicle.dailyRate === undefined ? null : `${paymentPeso(vehicle.dailyRate)}${copy.perDay}`, mode].filter(Boolean);
  return <div className="mt-3 flex items-center gap-2 rounded-xl bg-white p-2.5">
    <span className={tile}><CarFront size={19} aria-hidden="true" /></span>
    <div className="min-w-0 flex-1">
      <p className="text-[15px] font-semibold [overflow-wrap:anywhere]">{vehicle.name}</p>
      {details.length > 0 && <p className={muted}>{details.join(" · ")}</p>}
    </div>
    <span className={`max-w-[40%] rounded-full px-2 py-1 text-center text-[13px] font-semibold [overflow-wrap:anywhere] ${active ? "bg-[#E3F7EA] text-[#12703A]" : "bg-slate-100 text-slate-700"}`}>{active ? copy.active : copy.hidden}</span>
  </div>;
}

export function LiveCard({ vehicle }: { vehicle: EmptyVehicle }) {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  const [message, setMessage] = useState<"copied" | "copyError" | "shareError" | null>(null);
  const link = vehicle.link;

  async function copyLink() {
    if (!link) return;
    setMessage(null);
    try {
      await copyPromoText(link);
      setMessage("copied");
    } catch {
      setMessage("copyError");
    }
  }

  async function shareLink() {
    if (!link) return;
    setMessage(null);
    try {
      await sharePromoLink({ title: vehicle.name, url: link }, copyLink);
    } catch {
      setMessage("shareError");
    }
  }

  return <section lang={language} className={`${surface} border-[#BFE6CB] bg-[#E3F7EA]`}>
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#12703A] text-white"><Check size={21} aria-hidden="true" /></span>
      <div><h2 className={`${title} text-[#0B4A27]`}>{copy.live}</h2><p className={muted}>{copy.liveDetail}</p></div>
    </div>
    <VehicleRow vehicle={vehicle} active copy={copy} />
    {link ? <div className="mt-3 grid grid-cols-2 gap-2">
      <button type="button" onClick={shareLink} className={`${button} bg-[#0A47B1] text-white`}><Share2 size={17} className="shrink-0" aria-hidden="true" />{copy.share}</button>
      <button type="button" onClick={copyLink} className={`${button} border border-[#0A47B1] bg-white text-[#0A47B1]`}><Copy size={17} className="shrink-0" aria-hidden="true" />{copy.copy}</button>
    </div> : <p className={`mt-2 ${muted}`}>{copy.linkPending}</p>}
    <p aria-live="polite" className={`text-[13px] font-semibold ${message ? "mt-2" : "sr-only"}`}>{message && copy[message]}</p>
  </section>;
}

export function FirstBookingTips({ vehicle }: { vehicle: EmptyVehicle }) {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  const rows = [
    { label: copy.facebook, href: "/owner/promote", icon: Share2, show: Boolean(vehicle.link) },
    { label: copy.photos, href: `/owner/cars?edit=${vehicle.id}#vehicle-photos`, icon: Image, show: vehicle.photoCount < 5 },
    { label: copy.availability, href: "/owner/calendar", icon: CalendarDays, show: true },
  ];
  return <section lang={language} className={surface}>
    <h2 className={title}>{copy.tips}</h2>
    <ul className="mt-2 divide-y divide-[#E3EEF9]">
      {rows.filter(row => row.show).map(({ label, href, icon: Icon }) => <li key={href}>
        <Link href={href} className={`flex min-h-11 items-center gap-2 rounded-md py-2 text-[13px] font-semibold ${focus}`}>
          <span className={tile}><Icon size={17} aria-hidden="true" /></span><span className="flex-1">{label}</span>
          <ChevronRight size={16} className="shrink-0 text-[#5B6F89]" aria-hidden="true" />
        </Link>
      </li>)}
    </ul>
  </section>;
}

export function EarningsPlaceholder({ live = false }: { live?: boolean }) {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  return <section lang={language} className="rounded-2xl border border-dashed border-[#BBD3EE] bg-[#F8FBFF] p-4">
    <div aria-hidden="true" className="grid h-12 grid-cols-6 items-end gap-2">
      {[38, 55, 46, 72, 61, 90].map(height => <span key={height} className="rounded-t bg-[#E3EEF9]" style={{ height: `${height}%` }} />)}
    </div>
    <p className={`mt-2 ${muted}`}>{live ? copy.liveEarnings : copy.earnings}</p>
  </section>;
}

export function RecentEmpty() {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  return <section lang={language} className={surface}>
    <div className="flex items-center justify-between gap-2">
      <h2 className={title}>{copy.recent}</h2>
      <Link href="/owner/bookings" className={`inline-flex min-h-11 items-center gap-1 rounded-md text-[13px] font-semibold text-[#0A47B1] ${focus}`}>{copy.seeAll} <ArrowRight size={14} aria-hidden="true" /></Link>
    </div>
    <div className="px-2 py-4 text-center">
      <span className={`${tile} mx-auto rounded-full`}><ClipboardList size={19} aria-hidden="true" /></span>
      <p className={`mt-2 ${title}`}>{copy.noBookings}</p>
      <p className={`mt-1 ${muted}`}>{copy.requests}</p>
    </div>
  </section>;
}

export function HiddenVehicle({ vehicle, issue }: { vehicle: EmptyVehicle; issue: ListingIssue }) {
  const language = useOnboardingLanguage();
  const copy = mobileOwnerHomeCopy[language];
  const reason = listingIssueCopy(issue, language);
  return <>
    <section lang={language} className={`${surface} border-[#F0D99A] bg-[#FFF9EA]`}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FFF2D6] text-[#8A5A00]"><AlertTriangle size={19} aria-hidden="true" /></span>
        <div><h2 className={`${title} text-[#8A5A00]`}>{copy.hiddenTitle}</h2><p className={`mt-1 ${muted}`}>{reason.text}</p></div>
      </div>
      <Link href={reason.href} className={`${button} mt-3 min-h-[50px] bg-[#FFF2D6] text-[#8A5A00]`}>{reason.action}</Link>
    </section>
    <section lang={language} className={surface}>
      <h2 className={title}>{copy.vehicle}</h2>
      <VehicleRow vehicle={vehicle} active={false} copy={copy} />
    </section>
  </>;
}
