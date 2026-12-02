import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { messageCopy } from "@/lib/messages/content";

export type MessageInboxRow = { booking_id: string; peer_name: string; vehicle_label: string; start_date: string; end_date: string; booking_status: string; last_body: string | null; last_at: string | null; unread_count: number };

export function MessagesInbox({ rows, basePath }: { rows: MessageInboxRow[]; basePath: string }) {
  return <main className="mx-auto max-w-3xl space-y-5">
    <header><h1 className="font-heading text-2xl font-bold text-[#0F2342]">{messageCopy.en.messages}</h1><p className="mt-1 text-sm text-[#5B6F89]">{messageCopy.en.inbox}</p></header>
    {rows.length ? <ul className="divide-y divide-[#E3EEF9] overflow-hidden rounded-2xl border border-[#D6E6F7] bg-white">{rows.map(row => <li key={row.booking_id}><Link href={basePath==="/account/bookings"?`${basePath}/${row.booking_id}/messages`:`${basePath}/${row.booking_id}`} className="flex min-h-[76px] items-center gap-3 p-4 hover:bg-[#F7FAFE]">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#EAF4FF] text-[#0A47B1]"><MessageCircle size={21}/></span><span className="min-w-0 flex-1"><span className="block truncate font-semibold text-[#0F2342]">{row.peer_name} · {row.vehicle_label}</span><span className="mt-1 block truncate text-sm text-[#5B6F89]">{row.last_body}</span></span>{Number(row.unread_count)>0 && <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#D92D20] text-xs font-bold text-white">{Number(row.unread_count)>9?'9+':row.unread_count}</span>}
    </Link></li>)}</ul> : <section className="rounded-2xl border border-[#D6E6F7] bg-white p-6 text-center"><MessageCircle className="mx-auto text-[#8090A5]"/><p className="mt-3 font-semibold text-[#0F2342]">No booking messages yet</p><p className="mt-1 text-sm text-[#5B6F89]">Messages with your rental partner will appear here.</p></section>}
  </main>;
}
