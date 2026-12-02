"use client";

import { ShieldCheck } from "lucide-react";
import { NextSteps } from "@/components/apply/NextSteps";
import { useApplyPlan } from "@/components/apply/ApplyPlanContext";

export function ApplySidebar() {
  const { plans, selectedCode, setSelectedCode, unavailable } = useApplyPlan();
  const selected = plans.find((plan) => plan.code === selectedCode);
  return <aside className="space-y-4 lg:sticky lg:top-28 lg:mt-8">
    <div className="space-y-4 rounded-3xl border border-[#D6E6F7] bg-white p-6 shadow-sm">
      <h2 className="font-heading text-lg font-bold text-[#0F2342]">What happens next</h2><NextSteps/>
      {!unavailable&&<div className="rounded-xl bg-[#F3F9FF] px-4 py-3 text-sm text-[#51657F]">Plan: <strong className="text-[#0F2342]">{selected?.name??"Starter"}</strong> <a href="#choose-plan" onClick={()=>setSelectedCode(selected?.code??"starter")} className="ml-1 font-semibold text-[#0A47B1] underline">Change</a></div>}
      <div className="border-t border-[#E3EEF9] pt-4"><h3 className="font-semibold text-[#0F2342]">Have ready</h3><p className="mt-2 text-base leading-6 text-[#5B6F89]">Your valid ID for the selfie in Step 5. Vehicle photos, license, registration and payment QR can be added later from your dashboard.</p></div>
    </div>
    <div className="flex gap-3 rounded-2xl bg-[#0A47B1] p-5 text-sm leading-6 text-white"><ShieldCheck className="mt-0.5 shrink-0"/><p>We review every application to keep Kuyog Bohol safe for customers and owners.</p></div>
  </aside>;
}
