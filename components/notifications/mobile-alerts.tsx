"use client";

import { downPaymentNotificationCopy } from "@/lib/notifications/payment-copy";

import Link from "next/link";
import { Bell, CircleCheck, Clock3, MessageCircle, Settings, ShieldCheck, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dashboardCard, dashboardFocus } from "@/components/customer/trip-card";
import { createClient } from "@/lib/supabase/client";
import { useConnectionStatus } from "@/lib/connection/provider";
import { PhoneAlerts } from "./phone-alerts";
import type { NotificationItem } from "./list";

type Alert = NotificationItem & { type: string; booking_id: string | null };
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });
const relative = new Intl.RelativeTimeFormat("en-PH", { numeric: "auto", style: "short" });

function alertIcon(type: string) {
  if (["payment_verified", "booking_confirmed", "booking_payment_confirmation"].includes(type)) return { Icon: CircleCheck, color: "bg-[#E3F7EA] text-[#12703A]" };
  if (/message/.test(type)) return { Icon: MessageCircle, color: "bg-[#EAF4FF] text-[#0A3D91]" };
  if (type.includes("review") && !type.includes("payment")) return { Icon: Star, color: "bg-[#FFF2D6] text-[#8A5A00]" };
  if (/document|verification/.test(type)) return { Icon: ShieldCheck, color: "bg-[#EAF4FF] text-[#0A3D91]" };
  if (/payment|reminder/.test(type)) return { Icon: Clock3, color: "bg-[#FFF2D6] text-[#8A5A00]" };
  return { Icon: Bell, color: "bg-[#EAF4FF] text-[#0A3D91]" };
}

export function MobileAlerts({ items, error, unread, unreadOnly, now, vapidPublicKey, supportEmail }: {
  items: Alert[]; error: boolean; unread?: number; unreadOnly: boolean; now: number; vapidPublicKey: string; supportEmail: string;
}) {
  const router = useRouter();
  const offline = useConnectionStatus() === "offline";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function mark(item?: Alert) {
    setBusy(true);
    setMessage("");
    try {
      if (!item?.read_at) {
        const { error } = await createClient().rpc("mark_notifications_read", { p_ids: item ? [item.id] : null });
        if (error) throw error;
      }
      const href = item?.booking_id && item.url === "/account/bookings" ? `/account/bookings/${item.booking_id}` : item?.url;
      if (href) {
        if (href.startsWith("/") && !href.startsWith("//")) router.push(href);
        else window.location.assign(href);
      }
      if (!item?.read_at) router.refresh();
    } catch {
      setMessage("Couldn’t mark alerts as read. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const today = date.format(now);
  const groups = [
    { label: "Today", items: items.filter(row => date.format(new Date(row.created_at)) === today) },
    { label: "Earlier", items: items.filter(row => date.format(new Date(row.created_at)) !== today) },
  ];
  const action = `inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-[13px] font-semibold text-[#0A47B1] disabled:opacity-50 ${dashboardFocus}`;
  return <main className="mx-auto min-h-[calc(100svh-56px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] max-w-xl space-y-4 bg-[#F3F9FF] px-5 py-5 font-body text-[#0F2342] md:hidden">
    <header className="flex flex-wrap items-center justify-between gap-x-2">
      <h1 className="font-heading text-[28px] font-bold tracking-tight">Alerts</h1>
      <div className="flex items-center">
        {Boolean(unread) && <button type="button" disabled={busy || offline} onClick={() => void mark()} className={action}>Mark all read</button>}
        <Link href="/notifications/settings" aria-label="Settings" className={action}><Settings aria-hidden size={21}/></Link>
      </div>
    </header>
    {vapidPublicKey && <PhoneAlerts prompt vapidPublicKey={vapidPublicKey} supportEmail={supportEmail}/>}
    {unreadOnly && <Link href="/notifications" className={action}>Show all alerts</Link>}
    {message && <p role="alert" className="text-sm text-[#A12A2A]">{message}</p>}
    {error ? <div role="alert" className={`${dashboardCard} p-4 text-sm`}>Couldn’t load alerts. <button type="button" disabled={offline} onClick={() => router.refresh()} className={action}>Try again</button></div>
      : !items.length ? <p className={`${dashboardCard} p-5 text-sm text-[#5B6F89]`}>{unreadOnly ? "No unread alerts." : "No alerts yet. We’ll tell you when an owner confirms your booking."}</p>
        : groups.filter(group => group.items.length).map(group => <section key={group.label} className="space-y-2">
          <h2 className="font-heading text-base font-bold">{group.label}</h2>
          <ul className={`${dashboardCard} divide-y divide-[#E3EEF9]`}>{group.items.map(item => {
            const { Icon, color } = alertIcon(item.type);
            const mins = Math.max(0, Math.floor((now - Date.parse(item.created_at)) / 60_000));
            const time = mins < 1 ? "Just now" : mins < 60 ? relative.format(-mins, "minute")
              : mins < 1440 ? relative.format(-Math.floor(mins / 60), "hour") : relative.format(-Math.floor(mins / 1440), "day");
            return <li key={item.id}><button type="button" onClick={() => void mark(item)} disabled={busy || (offline && !item.read_at)}
              className={`flex min-h-16 w-full items-center gap-3 rounded-xl p-3 text-left ${dashboardFocus}`}>
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}><Icon size={19} aria-hidden/></span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold">{downPaymentNotificationCopy(item.title)}</span>
                {item.body && <span className="block truncate text-[13px] text-[#5B6F89]">{downPaymentNotificationCopy(item.body)}</span>}
                <time dateTime={item.created_at} className="block text-[13px] text-[#5B6F89]">{time}</time>
              </span>
              {!item.read_at && <><span className="sr-only">Unread</span><span aria-hidden className="size-2 shrink-0 rounded-full bg-[#0A47B1]"/></>}
            </button></li>;
          })}</ul>
        </section>)}
  </main>;
}
