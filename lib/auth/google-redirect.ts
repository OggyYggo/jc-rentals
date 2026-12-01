import { pickupPathPattern } from "@/lib/pickup/model";

export const defaultCustomerDestination = "/account";
export const googleNextCookie = "kb-google-next";
export const googleOwnerCookie = "kb-google-owner";

export function pickupReturnPath(value: string | null | undefined) {
  return value && (pickupPathPattern.test(value) || /^\/account\/bookings\/[a-f0-9-]{36}\/pickup$/i.test(value)) ? value : null;
}

export function accountReturnPath(value: string | null | undefined) {
  const pickup = pickupReturnPath(value);
  if (pickup) return pickup;
  if (value === "/agent" || value === "/staff" || value === "/account/profile" || value === "/account/bookings") return value;
  if (value && /^\/cars\/[0-9a-f-]{36}(?:\?[^#]*)?$/i.test(value)) return value;
  return defaultCustomerDestination;
}
