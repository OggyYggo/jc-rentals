"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SubmitButton } from "@/components/loading/SubmitButton";
import { cancelWithPreview } from "@/lib/cancellation-dialog";

export function PaymentCountdown({ deadline, now, home = false }: { deadline: string; now: number; home?: boolean }) {
  const [current, setCurrent] = useState(now);
  useEffect(() => {
    const timer = window.setInterval(() => setCurrent(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = Math.max(0, Math.ceil((Date.parse(deadline) - current) / 1000));
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor(remaining / 60) % 60;
  return <p className={`w-fit rounded-full px-3 py-1 text-sm font-semibold tabular-nums ${!home && remaining < 3600 ? "bg-[#FDE8E8] text-[#A12A2A]" : "bg-[#FFF2D6] text-[#8A5A00]"}`}>
    {remaining ? `${home ? "Pay in " : ""}${hours ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`}${home ? "" : " left"}` : "Payment window closed"}
  </p>;
}

export function CancelBookingButton({ id, reference }: { id: string; reference: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  async function cancel() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      await cancelWithPreview({ booking: { id, reference }, customer: true, refresh: router.refresh, setPending: () => {} });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  return <SubmitButton unstyled type="button" busy={pending} pendingText="Cancelling…" onClick={cancel}
    className="mt-4 h-[52px] w-full rounded-full border border-[#A12A2A] text-sm font-semibold text-[#A12A2A] md:hidden">
    Cancel booking
  </SubmitButton>;
}
