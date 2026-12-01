import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ListingStatus } from "@/components/onboarding/listing-status";
import { getOwnerContext } from "@/lib/owner-context";
import { ownerListingIssue, type OwnerListingStatus } from "@/lib/onboarding/listing";

export const instant = false;

export default async function OwnerPublicListingPage({ params }: PageProps<"/owner/cars/[carId]/listing">) {
  const [{ supabase, owner }, { carId }] = await Promise.all([getOwnerContext(), params]);
  const [vehicle, status] = await Promise.all([
    supabase.from("cars").select("id,brand,model,is_active").eq("id", carId).eq("owner_id", owner.id).maybeSingle(),
    supabase.rpc("owner_listing_status").maybeSingle<OwnerListingStatus>(),
  ]);
  if (vehicle.error && vehicle.error.code !== "22P02") throw new Error("Could not load your vehicle.");
  if (!vehicle.data) notFound();

  const car = vehicle.data;
  const issue = ownerListingIssue(status.data);
  if (!issue && car.is_active) redirect(`/cars/${car.id}`);

  return <section className="mx-auto max-w-lg space-y-3">
    <Link href="/owner/cars" className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-[#0A47B1] focus-visible:outline-2">Back to my vehicles</Link>
    <h1 className="font-heading text-2xl font-bold text-[#0F2342]">{car.brand} {car.model}</h1>
    <ListingStatus issues={[...(issue ? [issue] : []), ...(!car.is_active ? [{ kind: "publish" as const, vehicleId: car.id }] : [])]} />
  </section>;
}
