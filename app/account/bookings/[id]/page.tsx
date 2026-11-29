import { notFound } from "next/navigation";
import { bookingIdPattern } from "@/lib/pickup/model";
import { LegacyBookings } from "@/components/customer/legacy-bookings";

export const instant = false;

export default async function BookingDetails({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ review?: string }>;
}) {
  const { id } = await params;
  if (!bookingIdPattern.test(id)) notFound();
  return <LegacyBookings bookingId={id} searchParams={searchParams}/>;
}
