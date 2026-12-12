import { pageCopy } from "@/lib/public-page";
export function PlanPageFeature({ included }: { included: boolean }) {
  return included ? (
    <span className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl bg-[#EAF4FF] px-3 py-2 text-sm font-semibold text-[#0A3D91]">
      ✓ {pageCopy.en.feature}
      <span className="rounded-full bg-[#0A47B1] px-2 text-[13px] text-white">NEW</span>
    </span>
  ) : (
    <span className="mt-2 block text-sm text-[#5B6F89]">✕ {pageCopy.en.missing}</span>
  );
}
