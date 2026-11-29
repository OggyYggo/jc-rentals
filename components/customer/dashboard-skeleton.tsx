export function DashboardSkeleton({ label, card = true }: { label: string; card?: boolean }) {
  return <div role="status" aria-label={label} className="space-y-4 text-[#0F2342]">
    <div aria-hidden className="h-8 w-40 rounded-lg bg-[#EAF4FF] motion-safe:animate-pulse"/>
    {card && <div aria-hidden className="h-36 rounded-2xl border border-[#E3EEF9] bg-white motion-safe:animate-pulse"/>}
    <div aria-hidden className="space-y-2">{[1, 2, 3].map(row => <div key={row} className="h-16 rounded-2xl border border-[#E3EEF9] bg-white motion-safe:animate-pulse"/>)}</div>
  </div>;
}
