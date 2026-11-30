"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront, House, WalletCards } from "lucide-react";
import { SignOutForm } from "@/components/notifications/sign-out-form";
import { staffAction } from "@/components/staff/shared";
import type { ReactNode } from "react";

const tabs = [
  { href: "/agent", label: "Home", Icon: House },
  { href: "/agent/vehicles", label: "Vehicles", Icon: CarFront },
  { href: "/agent/earnings", label: "Earnings", Icon: WalletCards },
];

export function AgentWorkspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  return <div className="min-h-screen bg-[#F3F9FF] font-body text-sm text-[#0F2342]">
    <header className="border-b border-[#D6E6F7] bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link href="/agent" className="inline-flex min-h-11 items-center rounded-lg font-heading text-base font-bold focus-visible:outline-2 focus-visible:outline-[#0A47B1]">Agent workspace</Link>
        <div className="flex flex-wrap items-center gap-2"><Link href="/account" className={staffAction}>My account</Link><SignOutForm><button type="submit" className={staffAction}>Sign out</button></SignOutForm></div>
      </div>
    </header>
    <main className="mx-auto max-w-4xl space-y-4 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5">{children}</main>
    <nav aria-label="Agent workspace" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#D6E6F7] bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-4xl grid-cols-3 gap-2 p-2">
        {tabs.map(({href,label,Icon}) => {
          const active = path === href || (href !== "/agent" && path.startsWith(href + "/"));
          return <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center rounded-xl text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-[#0A47B1] ${active ? "bg-[#EAF4FF] text-[#0A47B1]" : "text-[#5B6F89]"}`}>
            <Icon size={19} aria-hidden />{label}
          </Link>;
        })}
      </div>
    </nav>
  </div>;
}
