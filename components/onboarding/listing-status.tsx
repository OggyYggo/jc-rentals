"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { listingIssueCopy } from "@/lib/onboarding/content";
import type { ListingIssue } from "@/lib/onboarding/listing";
import { secondary, useOnboardingLanguage, useUnobstructedPage } from "./shared";

type ReadyOnce = { seen: boolean; onShown: () => void };

function ReadyMessage({ onShown }: Pick<ReadyOnce, "onShown">) {
  const language = useOnboardingLanguage();
  const visible = useUnobstructedPage();
  const marked = useRef(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!visible || marked.current) return;
    marked.current = true;
    onShown();
  }, [visible, onShown]);

  if (closed) return null;
  return (
    <div
      lang={language}
      role="status"
      className="mb-3 flex items-center gap-2 rounded-xl bg-[#E3F7EA] py-1 pr-1 pl-3 text-sm font-semibold text-[#12703A]"
    >
      <p className="flex-1">
        {language === "ceb"
          ? "Makita sa mga customer ang imong sakyanan."
          : "Your vehicle is ready to appear to customers."}
      </p>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-[#0A47B1]"
        aria-label={language === "ceb" ? "Nasabtan" : "Got it"}
        onClick={() => setClosed(true)}
      >
        <X size={20} aria-hidden />
      </button>
    </div>
  );
}

export function ListingStatus({ issues, readyOnce }: { issues: ListingIssue[]; readyOnce?: ReadyOnce }) {
  const language = useOnboardingLanguage();
  if (!issues.length && readyOnce)
    return readyOnce.seen ? null : <ReadyMessage onShown={readyOnce.onShown} />;
  if (!issues.length)
    return (
      <p lang={language} className="mb-3 rounded-xl bg-[#E3F7EA] p-3 text-sm font-semibold text-[#12703A]">
        {language === "ceb"
          ? "Makita sa mga customer ang imong sakyanan."
          : "Your vehicle is ready to appear to customers."}
      </p>
    );
  return (
    <ul
      aria-label={language === "ceb" ? "Kahimtang sa listing" : "Listing status"}
      lang={language}
      className="mb-3 divide-y divide-[#EEDFB2] rounded-xl bg-[#FFF2D6] px-3 text-sm text-[#8A5A00]"
    >
      {issues.map((issue) => {
        const { text, href, action } = listingIssueCopy(issue, language);
        return (
          <li key={issue.kind} className="flex flex-wrap items-center justify-between gap-x-2 py-1">
            <span className="py-1.5 font-semibold">{text}</span>
            <Link href={href} className={secondary}>
              {action}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
