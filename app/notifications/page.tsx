import { DashboardNavigation } from "@/components/customer/dashboard-navigation";
import { MobileAlerts } from "@/components/notifications/mobile-alerts";
import { unreadCustomerAlerts } from "@/lib/customer-dashboard";
import { contactInbox } from "@/lib/contact/mail";
import { configuredPushPublicKey } from "@/lib/notifications/push-access";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NotificationList } from "@/components/notifications/list";

export const instant = false;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ unread?: string }> }) {
  await connection();
  const { unread } = await searchParams;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  let query = db.from("notifications").select("id,title,body,url,read_at,created_at,type,booking_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (unread === "1") query = query.is("read_at", null);
  const [{ data, error }, { data: profile }] = await Promise.all([query,
    db.from("profiles").select("role").eq("id", user.id).maybeSingle(),
  ]);
  const customer = profile?.role !== "admin" && profile?.role !== "owner";
  const unreadCount = customer ? await unreadCustomerAlerts(user.id) : undefined;
  return <>
    {customer && <div data-customer-alerts><MobileAlerts items={data ?? []} unreadOnly={unread === "1"} unread={unreadCount}
      error={Boolean(error)} now={new Date().getTime()} vapidPublicKey={configuredPushPublicKey()} supportEmail={contactInbox(process.env.CONTACT_INBOX_EMAIL)}/>
      <DashboardNavigation userId={user.id}/>
    </div>}
    <main className={`mx-auto max-w-3xl px-5 py-10 ${customer ? "hidden md:block" : ""}`}><div className="flex items-end justify-between"><div><p className="text-xs font-medium text-blue-700">Your account</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Notifications</h1></div><div className="flex gap-3 text-sm"><Link className="text-blue-700" href="/notifications">All</Link><Link className="text-blue-700" href="/notifications?unread=1">Unread</Link><Link className="text-blue-700" href="/notifications/settings">Settings</Link></div></div><NotificationList items={data ?? []}/></main></>;
}
