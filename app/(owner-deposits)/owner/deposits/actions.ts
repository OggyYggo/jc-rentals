"use server";

import { revalidatePath } from "next/cache";
import { withConnectionDeadline } from "@/lib/connection/request";
import { getOwnerContext } from "@/lib/owner-context";
import { validSafetyDepositDefault } from "@/lib/owner-safety-deposits";

export async function saveSafetyDeposit(mode: "none" | "required", car: number, motorcycle: number) {
  if (mode !== "none" && (mode !== "required" || !validSafetyDepositDefault(car) || !validSafetyDepositDefault(motorcycle))) return "failed";

  const { supabase } = await getOwnerContext({ allowInactive: true });
  const { error, status } = await withConnectionDeadline(signal => supabase.rpc("owner_set_safety_deposit", {
    p_mode: mode,
    p_car: mode === "required" ? car : null,
    p_motorcycle: mode === "required" ? motorcycle : null,
  }).abortSignal(signal));
  if (error) return status === 0 || status >= 500 ? "unknown" : "failed";
  revalidatePath("/owner/deposits");
  revalidatePath("/owner/cars");
  return "saved";
}
