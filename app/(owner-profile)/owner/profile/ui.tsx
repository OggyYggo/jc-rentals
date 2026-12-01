import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const profileFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]";
export const profileCard = "rounded-2xl border border-[#D6E6F7] bg-white p-4";

export function ProfileBack({ home = false }: { home?: boolean }) {
  return <Link href={home ? "/owner" : "/owner/profile"} className={`mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-[#0A47B1] ${profileFocus}`}>
    <ChevronLeft size={18} aria-hidden /> {home ? "Home" : "Profile"}
  </Link>;
}
