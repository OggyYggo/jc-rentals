export type OwnerSafetyDeposits = {
  safety_deposit_mode: "none" | "required";
  safety_deposit_car: number | null;
  safety_deposit_motorcycle: number | null;
};

export const safetyDepositColumns = "safety_deposit_mode,safety_deposit_car,safety_deposit_motorcycle";

export function ownerDefaultSafetyDeposit(settings: OwnerSafetyDeposits, vehicle: "car" | "motorcycle") {
  if (settings.safety_deposit_mode === "none") return 0;
  return Number(settings[vehicle === "motorcycle" ? "safety_deposit_motorcycle" : "safety_deposit_car"]);
}

export function validSafetyDepositDefault(amount: number) {
  return Number.isInteger(amount) && amount >= 100 && amount <= 100_000;
}
