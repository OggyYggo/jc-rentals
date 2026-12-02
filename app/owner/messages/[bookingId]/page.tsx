import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bookingIdPattern } from "@/lib/pickup/model";
import { BookingMessageThread } from "@/components/messages/booking-message-thread";

export const instant = false;

export default async function OwnerBookingMessages({params}:{params:Promise<{bookingId:string}>}) {
  const {bookingId}=await params;if(!bookingIdPattern.test(bookingId))notFound();const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
  const {data:thread}=await db.rpc("booking_message_thread_info",{p_booking:bookingId});const booking=thread?.[0];if(!booking)notFound();
  await db.rpc("mark_booking_thread_read",{p_booking:bookingId});const {data:messages}=await db.from("booking_messages").select("id,sender_id,sender_role,body,created_at,reported_at,quick_reply").eq("booking_id",bookingId).order("created_at");
  const closed=new Date().getTime()>=new Date(`${booking.end_date}T00:00:00+08:00`).getTime()+8*86400000;
  const staff=booking.viewer_role==="staff";
  return <BookingMessageThread bookingId={bookingId} viewerId={user.id} initialMessages={messages??[]} closed={closed} peer={booking.customer_name||"Customer"} vehicle={booking.vehicle_label||"Rental vehicle"} staff={staff}/>;
}
