import { OwnerDepositSettings } from "@/components/owner/deposit-settings";
import { readCancellationSettings } from "@/lib/cancellation-settings";
import { getOwnerContext } from "@/lib/owner-context";
import { safetyDepositColumns, type OwnerSafetyDeposits } from "@/lib/owner-safety-deposits";
import { saveSafetyDeposit } from "./actions";

export default async function OwnerDepositsPage() {
  const { supabase, owner } = await getOwnerContext({ allowInactive: true });
  const [{ data, error }, { depositRate }] = await Promise.all([
    supabase.from("owners").select(safetyDepositColumns).eq("id", owner.id).single<OwnerSafetyDeposits>(),
    readCancellationSettings(owner.id),
  ]);
  if (error || !data) throw new Error("Could not load your deposit settings.");
  return <OwnerDepositSettings settings={data} depositRate={depositRate} save={saveSafetyDeposit} />;
}
