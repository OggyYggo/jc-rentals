"use client";

import { useState } from "react";
import { copyPromoText, sharePromoLink } from "@/lib/promo/share";
import { Share2 } from "lucide-react";

export function PageShare({ url, compact = false }: { url: string; compact?: boolean }) {
  const [notice, setNotice] = useState("");
  async function send(copy = false) {
    const fallback = async () => {
      await copyPromoText(url);
      setNotice("Copied");
    };
    setNotice("");
    try {
      if (copy) await fallback();
      else await sharePromoLink({ url }, fallback);
    } catch {
      setNotice("Couldn’t share. Select the link to copy it.");
    }
  }
  const button =
    "inline-flex min-h-11 items-center gap-2 rounded-full bg-[#EAF4FF] px-4 text-sm font-semibold text-[#0A47B1]";
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {!compact && (
        <>
          <span className="w-full select-all text-sm break-all">{url}</span>
          <button type="button" className={button} onClick={() => send(true)}>
            Copy
          </button>
          <a
            className={button}
            target="_blank"
            rel="noopener noreferrer"
            href={"https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url)}
          >
            Facebook
          </a>
        </>
      )}
      <button type="button" className={button} onClick={() => send()}>
        <Share2 size={16} />
        Share
      </button>
      {!compact && (
        <button type="button" className={button} onClick={() => send()}>
          Share via Messenger
        </button>
      )}
      {notice && <span role="status">{notice}</span>}
    </div>
  );
}
