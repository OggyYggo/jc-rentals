import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/ui";
import { getAdminContext } from "@/lib/admin-context";
import { bookingIdPattern } from "@/lib/pickup/model";

type Message={id:string;sender_role:string;body:string;created_at:string;reported_at:string|null};
export const instant = false;

export default async function AdminReportedThread({params}:{params:Promise<{bookingId:string}>}){const {bookingId}=await params;if(!bookingIdPattern.test(bookingId))notFound();const {supabase}=await getAdminContext();const {data,error}=await supabase.rpc("admin_read_reported_booking_messages",{p_booking:bookingId});if(error||!data)notFound();return <><Link href="/admin/reported-messages" className="mb-3 inline-flex min-h-11 items-center text-sm underline">Back to reported threads</Link><AdminHeading title="Reported booking conversation" description="This administrative view was recorded in the audit log."/><ol className="space-y-3">{(data as Message[]).map(row=><li key={row.id} className="rounded-xl border bg-white p-4"><p className="mb-2 text-xs text-slate-500">{row.sender_role} · {new Date(row.created_at).toLocaleString()}{row.reported_at?" · Reported":""}</p><p className="whitespace-pre-wrap break-words">{row.body}</p></li>)}</ol></>;}
