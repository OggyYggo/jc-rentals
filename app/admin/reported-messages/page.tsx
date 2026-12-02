import Link from "next/link";
import { AdminHeading } from "@/components/admin/ui";
import { getAdminContext } from "@/lib/admin-context";

type Thread = { booking_id:string; reported_count:number; last_reported_at:string };
export const instant = false;

export default async function ReportedMessageThreads(){const {supabase}=await getAdminContext();const {data,error}=await supabase.rpc("admin_reported_message_threads");const rows=(data??[]) as Thread[];return <><AdminHeading title="Reported booking messages" description="Reported threads are available to authorized administrators for review."/>{error?<p role="alert" className="rounded-xl border bg-white p-4">Could not load reported threads.</p>:rows.length?<ul className="divide-y rounded-xl border bg-white">{rows.map(row=><li key={row.booking_id}><Link href={`/admin/reported-messages/${row.booking_id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50"><span>Booking {row.booking_id}</span><span className="text-sm text-slate-600">{row.reported_count} report(s) · {new Date(row.last_reported_at).toLocaleString()}</span></Link></li>)}</ul>:<p className="rounded-xl border bg-white p-5 text-sm">No reported booking messages.</p>}</>;}
