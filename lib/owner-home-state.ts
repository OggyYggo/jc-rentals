import type { ListingIssue } from "./onboarding/listing";

export type HomeState = "no_vehicles" | "hidden" | "live_empty" | "normal";

export function ownerHomeState(fleetTotal: number, recentCount: number, listingIssue: ListingIssue | null): HomeState {
  if (fleetTotal === 0) return "no_vehicles";
  if (recentCount > 0) return "normal";
  return listingIssue ? "hidden" : "live_empty";
}
