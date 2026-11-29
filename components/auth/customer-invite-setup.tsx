"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { PasswordField } from "./password-field";
import { SubmitButton } from "@/components/loading/SubmitButton";
import { validatePassword } from "@/lib/auth/password-policy";
import { useConnectionStatus } from "@/lib/connection/provider";
import { verifyCustomerInvitation, finishCustomerSetup } from "@/app/auth/invitation/actions";

const card = "mx-auto max-w-md space-y-4 px-5 py-10 font-body text-[#0F2342]";
const action = "min-h-11 w-full rounded-full bg-[#0A47B1] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1] disabled:opacity-50";

export function OpenCustomerInvite({ id }: { id: string }) {
  const router = useRouter();
  const token = useRef("");
  const [error, setError] = useState("");
  const [pending, submit] = useTransition();
  const offline = useConnectionStatus() === "offline";
  return <main className={card}>
    <h1 className="font-heading text-2xl font-bold">You’re invited to Kuyog Bohol</h1>
    <p className="text-sm text-[#5B6F89]">Open your invitation to set up your account.</p>
    {error && <p role="alert" className="text-sm text-[#A12A2A]">{error}</p>}
    <SubmitButton unstyled type="button" className={action} busy={pending} disabled={offline} onClick={() => {
      token.current ||= new URLSearchParams(window.location.hash.slice(1)).get("token_hash") ?? "";
      if (!token.current) return router.replace("/auth/invite-expired");
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setError("");
      submit(async () => {
        try { const result = await verifyCustomerInvitation(id, token.current); if (result?.error) setError(result.error); }
        catch { setError("We couldn’t open the invitation. Try again shortly."); }
      });
    }}>Set up my account</SubmitButton>
  </main>;
}

export function CreateInvitedPassword({ name, email }: { name: string; email: string }) {
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [pending, submit] = useTransition();
  const offline = useConnectionStatus() === "offline";
  const failures = validatePassword(password, { fullName: name, email });
  return <main className={card}>
    <h1 className="font-heading text-2xl font-bold">Welcome, {name.split(/\s+/)[0]}</h1>
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      if (pending || offline || !agreed || failures.length) return;
      setError("");
      submit(async () => {
        try { const result = await finishCustomerSetup(password, agreed); if (result?.error) setError(result.error); }
        catch { setError("We couldn’t finish setup. Try again."); }
      });
    }}>
      <label className="block text-sm font-semibold">Email<input readOnly value={email} autoComplete="email"
        className="mt-1 block min-h-11 w-full rounded-lg border border-[#D6E6F7] bg-[#F3F9FF] px-3 text-base"/></label>
      <PasswordField label="Create password" value={password} onChange={setPassword} failures={failures} disabled={pending} roomy/>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" required checked={agreed} onChange={event => setAgreed(event.target.checked)} className="size-5 shrink-0 accent-[#0A47B1]"/>
        <span>I agree to the <Link href="/terms" className="text-[#0A47B1] underline">Terms</Link> and <Link href="/privacy" className="text-[#0A47B1] underline">Privacy notice</Link>.</span>
      </label>
      {error && <p role="alert" className="text-sm text-[#A12A2A]">{error}</p>}
      <SubmitButton unstyled type="submit" busy={pending} disabled={!agreed || failures.length > 0 || offline} className={action}>Create account</SubmitButton>
    </form>
  </main>;
}
