"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Phone } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { focus, useOnboardingLanguage } from "@/components/onboarding/shared";
import { mobileNumberCopy } from "@/lib/onboarding/content";
import { normalizeMobile } from "@/lib/customer-phone";
import { createClient } from "@/lib/supabase/client";

const Prompt = createContext<((button: HTMLButtonElement) => void) | null>(null);
const button =
  "inline-flex min-h-[50px] items-center justify-center rounded-full bg-[#8A5A00] px-4 py-2 text-center text-sm font-semibold text-white " +
  focus;

export function MobileNumberProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const router = useRouter();
  const language = useOnboardingLanguage();
  const copy = mobileNumberCopy[language];
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<"invalid" | "failed" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 3000);
    return () => clearTimeout(timer);
  }, [saved]);

  function show(button: HTMLButtonElement) {
    trigger.current = button;
    setError(null);
    setOpen(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || saving) return;
    const phone = normalizeMobile(input.current?.value ?? "");
    if (!phone) {
      setError("invalid");
      input.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const { error } = await createClient()
        .from("profiles")
        .update({ phone })
        .eq("id", userId)
        .eq("role", "customer")
        .select("id")
        .single();
      if (error) throw error;
      setOpen(false);
      setSaved(true);
      router.refresh();
    } catch {
      setError("failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Prompt.Provider value={userId && !saved ? show : null}>
      {children}
      {saved && (
        <p
          role="status"
          lang={language}
          className="fixed inset-x-0 top-24 z-[85] mx-auto w-fit rounded-full bg-[#E3F7EA] px-5 py-3 text-sm font-semibold text-[#12703A] shadow-md"
        >
          {copy.saved}
        </p>
      )}
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!saving) setOpen(next);
        }}
      >
        <ResponsiveSheet initialFocus={input} finalFocus={trigger} lang={language}>
          <Dialog.Title className="font-heading text-xl font-bold">{copy.title}</Dialog.Title>
          <Dialog.Description className="mt-2 leading-6 text-[#51657F]">
            {copy.description}
          </Dialog.Description>
          <form className="mt-5" onSubmit={save}>
            <label htmlFor={id} className="font-semibold">
              {copy.label}
            </label>
            <div
              className={`mt-2 flex min-h-[50px] items-center rounded-xl border focus-within:ring-2 focus-within:ring-[#0A47B1] ${error === "invalid" ? "border-[#C0392B]" : "border-[#B4C9E2]"}`}
            >
              <span className="border-r border-[#D6E6F7] px-4 font-semibold" aria-hidden>
                +63
              </span>
              <input
                ref={input}
                id={id}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="917 123 4567"
                className="min-h-12 min-w-0 flex-1 px-3 text-base outline-none"
                readOnly={saving}
                aria-invalid={error === "invalid"}
                aria-describedby={id + "-help"}
                onChange={() => setError(null)}
              />
            </div>
            <p id={id + "-help"} className="mt-2 text-[13px] text-[#51657F]">
              {copy.hint}
            </p>
            {error && (
              <p role="alert" className="mt-2 text-sm text-[#C0392B]">
                {copy[error]}
              </p>
            )}
            <button className={button + " mt-5 w-full disabled:opacity-60"} disabled={saving}>
              {saving ? copy.saving : copy.save}
            </button>
            <Dialog.Close
              type="button"
              disabled={saving}
              className={"mt-2 min-h-11 w-full font-semibold text-[#0A47B1] " + focus}
            >
              {copy.later}
            </Dialog.Close>
          </form>
        </ResponsiveSheet>
      </Dialog.Root>
    </Prompt.Provider>
  );
}

export function MobileNumberNotice({
  booking = false,
  fallback = false,
}: {
  booking?: boolean;
  fallback?: boolean;
}) {
  const show = useContext(Prompt);
  const language = useOnboardingLanguage();
  const copy = mobileNumberCopy[language];
  if (!show) return null;
  return (
    <section
      lang={language}
      role={fallback ? "alert" : undefined}
      className="my-4 rounded-2xl border border-[#F0D99A] bg-[#FFF9EA] p-4 text-sm leading-6 text-[#6B4A00]"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#FFF2D6]">
          <Phone size={21} aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-base font-bold">{copy.heading}</h2>
          <p className="mt-1">{booking ? copy.pickup : copy.body}</p>
        </div>
      </div>
      {(!booking || fallback) && (
        <button type="button" className={button + " mt-3 w-full"} onClick={(e) => show(e.currentTarget)}>
          {fallback ? copy.contact : copy.add}
        </button>
      )}
    </section>
  );
}

export function MobileBookingButton({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const show = useContext(Prompt);
  const copy = mobileNumberCopy[useOnboardingLanguage()];
  return show ? (
    <button type="button" className={button + " " + className} onClick={(e) => show(e.currentTarget)}>
      {copy.continue}
    </button>
  ) : (
    children
  );
}
