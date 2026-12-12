"use client";

import { useState } from "react";
import { ListingStatus } from "@/components/onboarding/listing-status";
import {
  MobileNumberNotice,
  MobileNumberProvider,
  MobileBookingButton,
} from "@/components/customer/mobile-number";

export default function PhoneReadyFixture() {
  const [shown, setShown] = useState(0);
  const [issue, setIssue] = useState(true);
  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <MobileNumberProvider userId="00000000-0000-4000-8000-000000000001">
        <MobileNumberNotice />
        <MobileNumberNotice booking />
        <label>
          <input type="checkbox" /> Accepted policy
        </label>
        <MobileBookingButton>
          <button>Reserve</button>
        </MobileBookingButton>
      </MobileNumberProvider>
      <MobileNumberProvider userId={null}>
        <MobileNumberNotice />
      </MobileNumberProvider>
      <section data-testid="owner">
        <button className="min-h-11" onClick={() => setIssue(!issue)}>
          Toggle issue
        </button>
        <ListingStatus
          issues={issue ? [{ kind: "inactive" }] : []}
          readyOnce={{ seen: false, onShown: () => setShown((n) => n + 1) }}
        />
        <output>{shown}</output>
      </section>
      <section data-testid="returning">
        <ListingStatus issues={[]} readyOnce={{ seen: true, onShown: () => setShown((n) => n + 1) }} />
      </section>
      <section data-testid="listing">
        <ListingStatus issues={[]} />
      </section>
    </main>
  );
}
