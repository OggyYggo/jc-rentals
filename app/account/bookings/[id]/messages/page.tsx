import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bookingIdPattern } from "@/lib/pickup/model";
import { BookingMessageThread } from "@/components/messages/booking-message-thread";

export const instant = false;

export default async function CustomerBookingMessages({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;if(!bookingIdPattern.test(id))notFound();const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
  const {data:thread}=await db.rpc("booking_message_thread_info",{p_booking:id});const booking=thread?.[0];if(!booking)notFound();
  await db.rpc("mark_booking_thread_read",{p_booking:id});const {data:messages}=await db.from("booking_messages").select("id,sender_id,sender_role,body,created_at,reported_at,quick_reply").eq("booking_id",id).order("created_at");
  const closed=new Date().getTime()>=new Date(`${booking.end_date}T00:00:00+08:00`).getTime()+8*86400000;
  return <BookingMessageThread bookingId={id} viewerId={user.id} initialMessages={messages??[]} closed={closed} peer={booking.business_name??"Rental owner"} vehicle={booking.vehicle_label??"Rental vehicle"}/>;
}
