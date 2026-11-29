import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Invitation expired", robots: { index: false, follow: false } };

export default function InviteExpiredPage() {
  return <main className="mx-auto max-w-md px-5 py-12 font-body text-[#0F2342]">
    <h1 className="font-heading text-2xl font-bold">This invitation has expired</h1>
    <p className="mt-2 text-sm text-[#5B6F89]">Ask Kuyog Bohol for a fresh invitation to continue.</p>
    <Link href="/contact" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[#0A47B1] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]">Ask for a new invite</Link>
  </main>;
}
