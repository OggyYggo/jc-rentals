import { Suspense } from "react";
import { dashboardTrips, unreadCustomerAlerts } from "@/lib/customer-dashboard";
import { MobileTabs } from "./mobile-tabs";

async function TabCounts({ userId }: { userId: string }) {
  const [trips, unread] = await Promise.all([dashboardTrips(userId), unreadCustomerAlerts(userId)]);
  return <MobileTabs trips={trips.rows.filter(row => row.status === "awaiting_payment" || row.reviewable).length} unread={unread}/>;
}

export function DashboardNavigation({ userId }: { userId: string }) {
  return <Suspense fallback={<MobileTabs/>}><TabCounts userId={userId}/></Suspense>;
}
