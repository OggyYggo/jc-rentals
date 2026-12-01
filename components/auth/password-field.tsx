"use client";

import { useId, useState } from "react";
import { Check, X } from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { useOnboardingLanguage } from "@/components/onboarding/shared";
import { authCopy } from "@/lib/onboarding/content";
import { validatePassword, type PasswordIdentity, type PasswordRule } from "@/lib/auth/password-policy";
import { passwordWords } from "@/lib/auth/password-words";
import { authButton, authInput, authLink } from "./shared";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  failures?: PasswordRule[];
  mismatch?: boolean;
  disabled?: boolean;
  current?: boolean;
  identity?: PasswordIdentity;
  onSuggestion?: (value: string) => void;
};

function randomIndex(size: number) {
  const bytes = new Uint16Array(1);
  const limit = 65536 - 65536 % size;
  do { crypto.getRandomValues(bytes); } while (bytes[0] >= limit);
  return bytes[0] % size;
}

function suggest(identity?: PasswordIdentity) {
  let value: string;
  do {
    const words = Array.from({ length: 3 }, () => passwordWords[randomIndex(passwordWords.length)]);
    value = `${words.join(" ")} ${String(randomIndex(100)).padStart(2, "0")}`;
  } while (validatePassword(value, identity).length);
  return value;
}

export function PasswordField({ label, value, onChange, failures, mismatch, disabled, current, identity, onSuggestion }: Props) {
  const id = useId();
  const copy = authCopy[useOnboardingLanguage()];
  const [visible, setVisible] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const describedBy = [failures ? `${id}-rules` : "", mismatch ? `${id}-match` : ""].filter(Boolean).join(" ") || undefined;
  return <div className="space-y-2 text-[17px]">
    <label htmlFor={id} className="font-semibold">{label}</label>
    <div className="flex rounded-xl border border-[#AFC5DC] bg-white focus-within:ring-2 focus-within:ring-[#0A47B1]">
      <input id={id} required disabled={disabled} autoComplete={current ? "current-password" : "new-password"} autoCapitalize="none" spellCheck={false}
        type={visible ? "text" : "password"} value={value} onChange={event => onChange(event.target.value)}
        aria-describedby={describedBy} aria-invalid={mismatch || undefined}
        className={`${authInput} min-w-0 flex-1 border-0 focus-visible:outline-none`} />
      <button type="button" disabled={disabled} aria-controls={id}
        onClick={() => setVisible(!visible)} className={`${authLink} w-[72px] shrink-0 px-0`}>
        {visible ? copy.hide : copy.show}
      </button>
    </div>
    {failures && <div id={`${id}-rules`} className="space-y-2 text-[#5B6F89]">
      <p>{copy.hint}</p>
      <ul className="grid gap-2">
        {([["length", copy.min], ["common", copy.uncommon]] as const).map(([rule, text]) => {
          const met = Boolean(value) && !failures.includes(rule);
          return <li key={rule} className="flex items-start gap-2">
            <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full ${met ? "bg-[#E3F7EA] text-[#12703A]" : "bg-[#EAF4FF] text-[#5B6F89]"}`}>{met ? <Check size={16} /> : <X size={15} />}</span>
            <span><span className="font-semibold">{met ? copy.met : copy.required}</span> {text}</span>
          </li>;
        })}
      </ul>
    </div>}
    {mismatch && <p id={`${id}-match`} role="alert" className="text-[#8A5A00]">{copy.mismatch}</p>}
    {failures && <Dialog.Root open={Boolean(suggestion)} onOpenChange={open => setSuggestion(open ? suggest(identity) : "")}>
      <Dialog.Trigger type="button" disabled={disabled} className={authLink}>{copy.suggest}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[100] bg-[#0F2342]/50" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-[101] mx-auto grid max-h-[85dvh] max-w-lg gap-4 overflow-auto rounded-t-3xl bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] font-body text-[17px] text-[#0F2342] motion-safe:transition-[opacity,transform] motion-safe:duration-250 motion-safe:ease-[cubic-bezier(.22,1,.36,1)] motion-safe:data-[starting-style]:translate-y-4 motion-safe:data-[ending-style]:translate-y-4 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0">
          <Dialog.Title className="font-heading text-2xl font-bold">{copy.suggestedTitle}</Dialog.Title>
          <p aria-live="polite" aria-atomic="true" className="break-words rounded-2xl border-2 border-dashed border-[#AFC5DC] bg-[#F3F9FF] p-4 text-2xl font-semibold">{suggestion}</p>
          <Dialog.Description>{copy.suggestionHelp}</Dialog.Description>
          <button type="button" className={authButton} onClick={() => {
            onChange(suggestion);
            onSuggestion?.(suggestion);
            setVisible(true);
            setSuggestion("");
          }}>{copy.useSuggestion}</button>
          <button type="button" className={authLink} onClick={() => setSuggestion(suggest(identity))}>{copy.another}</button>
          <Dialog.Close type="button" className={authLink}>{copy.back}</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>}
  </div>;
}
