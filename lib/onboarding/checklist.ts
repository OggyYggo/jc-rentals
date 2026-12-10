import type { ListingIssue } from "./listing";

export const depositGuideHref = "/owner/help?guide=deposit";

export type ChecklistVehicle = {
  is_active: boolean;
  car_photos: unknown[];
  car_rates: { daily_rate: number | string | null }[];
};

function hasDailyRate(car: ChecklistVehicle) {
  return car.car_rates.some(rate => Number(rate.daily_rate) > 0);
}

export function vehicleChecklistState(cars: ChecklistVehicle[]) {
  return {
    added: cars.length > 0,
    ready: cars.some(car => car.is_active && car.car_photos.length >= 3
      && hasDailyRate(car)),
  };
}

export function hasStartingCredits(invoice: boolean, available: number | null, minimum: number | null) {
  return invoice || (available !== null && minimum !== null ? available >= minimum : null);
}

export function qrChecklistState(options: { qr_path: string; verified: boolean; rejection_reason: string | null; is_active?: boolean }[],
  legacy: { payment_qr_path: string | null; payment_qr_verified: boolean } | null): "done" | "review" | "todo" | null {
  if (!options.length) {
    if (!legacy) return null;
    if (legacy.payment_qr_verified) return "done";
    return legacy.payment_qr_path ? "review" : "todo";
  }
  if (options.some(option => option.is_active !== false && option.verified)) return "done";
  return options.some(option => option.is_active !== false && option.qr_path && !option.rejection_reason) ? "review" : "todo";
}

export function vehicleSetupIssues(cars: (ChecklistVehicle & { id: string })[]): ListingIssue[] {
  const state = vehicleChecklistState(cars);
  if (state.ready) return [];
  if (!state.added) return [{ kind: "addVehicle" }];
  const issues = cars.map(car => {
    const missing: ListingIssue[] = [];
    if (!car.is_active) missing.push({ kind: "publish", vehicleId: car.id });
    if (car.car_photos.length < 3) missing.push({ kind: "photos", count: car.car_photos.length, vehicleId: car.id });
    if (!hasDailyRate(car)) missing.push({ kind: "rate", vehicleId: car.id });
    return missing;
  });
  // Guide the owner through the vehicle closest to being ready.
  return issues.reduce((best, current) => current.length < best.length ? current : best);
}
