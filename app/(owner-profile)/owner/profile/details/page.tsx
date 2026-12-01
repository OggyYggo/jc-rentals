import { ErrorState } from "@/components/loading/ErrorState";
import { getOwnerProfile } from "../data";
import { ProfileBack } from "../ui";
import { OwnerDetailsForm } from "./form";

export const instant = false;

export default async function OwnerDetailsPage() {
  const { user, profile, owner } = await getOwnerProfile();
  return <>
    <ProfileBack />
    <h1 className="mb-4 font-heading text-2xl font-bold">Your details</h1>
    {owner ? <OwnerDetailsForm fullName={profile.full_name ?? ""} phone={owner.contact_phone ?? ""}
      businessName={owner.business_name ?? ""} email={user.email ?? ""} hasBusiness={owner.has_business} />
      : <ErrorState variant="connection" message="Couldn’t load your contact details." />}
  </>;
}
