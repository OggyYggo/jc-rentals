"use client";

import Link from "next/link";
import { listingIssueCopy } from "@/lib/onboarding/content";
import type { ListingIssue } from "@/lib/onboarding/listing";
import { secondary, useOnboardingLanguage } from "./shared";

export function ListingStatus({ issues }: { issues: ListingIssue[] }) {
  const language = useOnboardingLanguage();
  if (!issues.length) return <p lang={language} className="mb-3 rounded-xl bg-[#E3F7EA] p-3 text-sm font-semibold text-[#12703A]">
    {language === "ceb" ? "Makita sa mga customer ang imong sakyanan." : "Your vehicle is ready to appear to customers."}
  </p>;
  return <ul aria-label={language === "ceb" ? "Kahimtang sa listing" : "Listing status"} lang={language} className="mb-3 divide-y divide-[#EEDFB2] rounded-xl bg-[#FFF2D6] px-3 text-sm text-[#8A5A00]">
    {issues.map(issue => {
      const { text, href, action } = listingIssueCopy(issue, language);
      return <li key={issue.kind} className="flex flex-wrap items-center justify-between gap-x-2 py-1">
        <span className="py-1.5 font-semibold">{text}</span><Link href={href} className={secondary}>{action}</Link>
      </li>;
    })}
  </ul>;
}
