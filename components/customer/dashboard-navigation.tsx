import { Suspense } from "react";
import { unreadCustomerAlerts } from "@/lib/customer-dashboard";
import { MobileTabs } from "./mobile-tabs";
import { createClient } from "@/lib/supabase/server";

async function TabCounts({ userId }: { userId: string }) {
  const [unread, messages] = await Promise.all([unreadCustomerAlerts(userId), createClient().then(db=>db.rpc("my_booking_message_inbox"))]);
  const unreadThreads = (messages.data??[]).filter((row:{unread_count:number})=>Number(row.unread_count)>0).length;
  return <MobileTabs trips={unreadThreads} unread={unread}/>;
}

export function DashboardNavigation({ userId }: { userId: string }) {
  return <Suspense fallback={<MobileTabs/>}><TabCounts userId={userId}/></Suspense>;
}
