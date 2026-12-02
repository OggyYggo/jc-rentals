"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, CalendarDays, House, UserRound, MessageCircle } from "lucide-react";
import { Suspense } from "react";
import { usePageRefresh } from "@/components/layout/PageHeader";
import { useStandalone } from "@/components/layout/PullToRefresh";

const tabs = [
  { href: "/account", label: "Home", Icon: House },
  { href: "/account/bookings", label: "Trips", Icon: CalendarDays },
  { href: "/account/messages", label: "Messages", Icon: MessageCircle },
  { href: "/notifications", label: "Alerts", Icon: Bell },
  { href: "/account/profile", label: "Profile", Icon: UserRound },
];

function TabBar({ trips, unread }: { trips?: number; unread?: number }) {
  const path = usePathname();
  const search = useSearchParams();
  const refresh = usePageRefresh();
  const standalone = useStandalone();
  if (!tabs.some(tab => tab.href === path) ||
      (path === "/account/profile" && ["details", "documents"].includes(search.get("section") ?? "")) ||
      (path === "/account/bookings" && search.has("review"))) return null;

  return <nav data-customer-tabs aria-label="Customer dashboard" className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E3EEF9] bg-white pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] font-body md:hidden print:hidden">
    <div className="mx-auto grid max-w-xl grid-cols-5">
      {tabs.map(({ href, label, Icon }) => {
        const active = path === href;
        const count = href === "/account/bookings" ? trips : href === "/notifications" ? unread : undefined;
        return <Link key={href} href={href} aria-current={active ? "page" : undefined}
          aria-label={count ? `${label}, ${count} ${label === "Trips" ? "to do" : "unread"}` : undefined}
          onClick={event => {
            if (!active || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            window.scrollTo({ top: 0 });
            if (standalone) refresh?.();
          }}
          className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0A47B1] ${active ? "text-[#0A47B1]" : "text-[#5B6F89]"}`}>
          <span className={`relative grid h-7 w-14 place-items-center rounded-full ${active ? "bg-[#EAF4FF]" : ""}`}>
            <Icon aria-hidden size={20}/>
            {!!count && <span aria-hidden className="absolute -right-1 -top-0.5 min-w-5 rounded-full bg-[#0A47B1] px-1 text-center text-[13px] leading-5 text-white">{count > 9 ? "9+" : count}</span>}
          </span>
          {label}
        </Link>;
      })}
    </div>
  </nav>;
}

export function MobileTabs(props: { trips?: number; unread?: number }) {
  return <Suspense fallback={null}><TabBar {...props}/></Suspense>;
}
