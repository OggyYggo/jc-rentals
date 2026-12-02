import { notFound } from "next/navigation";
import { BookingMessageThread } from "@/components/messages/booking-message-thread";
import { bookingIdPattern } from "@/lib/pickup/model";
import { staffContext } from "@/lib/staff/context";

export const instant = false;
export default async function StaffBookingMessages({params}:{params:Promise<{bookingId:string}>}){const {bookingId}=await params;if(!bookingIdPattern.test(bookingId))notFound();const {db,user}=await staffContext();const {data:rows}=await db.rpc("booking_message_thread_info",{p_booking:bookingId});const thread=rows?.[0];if(!thread||thread.viewer_role!=="staff")notFound();await db.rpc("mark_booking_thread_read",{p_booking:bookingId});const {data:messages}=await db.from("booking_messages").select("id,sender_id,sender_role,body,created_at,reported_at,quick_reply").eq("booking_id",bookingId).order("created_at");const closed=new Date().getTime()>=new Date(`${thread.end_date}T00:00:00+08:00`).getTime()+8*86400000;return <main className="min-h-screen bg-[#F3F9FF] px-3 py-4 pb-20"><BookingMessageThread bookingId={bookingId} viewerId={user.id} initialMessages={messages??[]} closed={closed} peer={thread.customer_name||"Customer"} vehicle={thread.vehicle_label||"Rental vehicle"} staff/></main>;}
