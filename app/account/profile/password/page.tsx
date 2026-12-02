import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PasswordUpdateForm } from "@/components/auth/password-update-form";

export const instant = false;

export default function CustomerPasswordPage() {
  return <section className="mx-auto max-w-lg space-y-4">
    <Link href="/account/profile" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#0A3D91]"><ChevronLeft size={17} aria-hidden="true"/>Back to profile</Link>
    <PasswordUpdateForm mode="customer-profile" />
  </section>;
}
