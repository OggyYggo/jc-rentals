export type OwnerListingStatus = {
  can_accept: boolean;
  reason: "inactive" | "qr" | "credits" | "invoice" | "unknown" | null;
  available: number | null;
  minimum: number;
};

export type ListingIssue =
  | { kind: "inactive" | "qr" | "invoice" | "unknown" | "addVehicle" }
  | { kind: "credits"; available: number; minimum: number }
  | { kind: "publish" | "rate"; vehicleId: string }
  | { kind: "photos"; vehicleId: string; count: number };

export function ownerListingIssue(status: OwnerListingStatus | null): ListingIssue | null {
  if (status?.can_accept === true) return null;
  if (status?.reason === "credits" && status.available !== null) {
    return { kind: "credits", available: status.available, minimum: status.minimum };
  }
  const reason = status?.reason;
  return { kind: reason === "inactive" || reason === "qr" || reason === "invoice" ? reason : "unknown" };
}
