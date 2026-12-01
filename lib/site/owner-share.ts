import { cacheLife } from "next/cache";
import { getPublicPlans } from "@/lib/plans/queries";
import { defaultShareImage } from "./public-metadata";

export type OwnerSharePath = "/for-owners" | "/apply" | "/pricing";

export function ownerShareImage(path: OwnerSharePath) {
  return {
    ...defaultShareImage,
    url: `${path}/opengraph-image?v=2`,
    alt: "Get more bookings for your vehicles in Bohol with Kuyog Bohol",
  };
}

export async function starterShareTerms() {
  "use cache";
  cacheLife("hours");
  const { plans } = await getPublicPlans();
  const starter = plans.find(plan => plan.code === "starter");
  const rate = Number(starter?.commission_rate);
  const percent = Number.isFinite(rate) && rate > 0
    ? new Intl.NumberFormat("en-PH", { style: "percent", maximumFractionDigits: 2 }).format(rate)
    : null;
  return { free: !!starter && Number(starter.price_php) === 0, percent };
}

export async function ownerShareDescription() {
  const { percent } = await starterShareTerms();
  return "List your cars and motorcycles on Kuyog Bohol. Customers pay a down payment to your own QR. You confirm."
    + (percent ? ` Starter charges ${percent} only on confirmed bookings.` : "");
}
