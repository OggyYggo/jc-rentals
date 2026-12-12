import { ownerWorkCounts } from "@/lib/owner-work-counts";
import { Suspense, type ReactNode } from "react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { getOwnerContext } from "@/lib/owner-context";

async function OwnerLayoutContent({ children, allowInactive }: { children: ReactNode; allowInactive: boolean }) {
  const { user, owner, supabase } = await getOwnerContext({ allowInactive });
  const [{ pendingBookings, bookingRequests }, { data: reviews }, { data: inbox }] = await Promise.all([
    ownerWorkCounts(owner.id),
    supabase.rpc("owner_review_counts").maybeSingle<{ unanswered: number }>(),
    supabase.rpc("my_booking_message_inbox"),
  ]);
  const unreadMessages = (inbox ?? []).reduce((sum: number, row: { unread_count: number }) => sum + Number(row.unread_count || 0), 0);
  const launch = Date.parse(process.env.OWNER_PUBLIC_PAGE_LAUNCH ?? "2026-12-12T00:00:00+08:00");
  const now = new Date().getTime();
  const pageNew = launch <= now && now < launch + 14 * 86400000;
  return <OwnerShell pageEntry={owner.is_active} pageNew={pageNew} userId={user.id} email={user.email ?? "Owner"} businessName={owner.business_name} pendingBookings={pendingBookings} bookingRequests={bookingRequests ?? 0} unansweredReviews={reviews?.unanswered ?? 0} unreadMessages={unreadMessages}>{children}</OwnerShell>;
}

function OwnerLoading() {
  return <div className="min-h-screen bg-[#f4f7fc] lg:pl-[250px]"><div className="h-[68px] border-b border-[#e8edf4] bg-white"/><main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-7"><div className="mb-6 h-16 animate-pulse rounded-xl bg-white"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map(item => <div key={item} className="h-32 animate-pulse rounded-xl border border-[#e7ecf3] bg-white"/>)}</div><div className="mt-5 h-80 animate-pulse rounded-xl border border-[#e7ecf3] bg-white"/></main></div>;
}

export function OwnerWorkspaceLayout({ children, allowInactive = false }: { children: ReactNode; allowInactive?: boolean }) {
  return <Suspense fallback={<OwnerLoading/>}><OwnerLayoutContent allowInactive={allowInactive}>{children}</OwnerLayoutContent></Suspense>;
}
