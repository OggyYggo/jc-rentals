import type { ReactNode } from "react";
import { OfflineBanner } from "@/lib/connection/provider";

export const metadata = { robots: { index: false, follow: false } };

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <main className="min-h-dvh bg-[#F3F9FF] px-4 pb-6 pt-4 font-body text-[#0F2342]">
    <div className="mx-auto max-w-lg">
      <OfflineBanner />
      {children}
    </div>
  </main>;
}
