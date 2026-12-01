import { PasswordUpdateForm } from "@/components/auth/password-update-form";
import { getOwnerProfile } from "../data";
import { ProfileBack } from "../ui";

export const instant = false;

export default async function OwnerPasswordPage() {
  const { owner } = await getOwnerProfile();
  return <><ProfileBack /><PasswordUpdateForm mode="owner-profile" hasPassword={owner?.has_password} /></>;
}
