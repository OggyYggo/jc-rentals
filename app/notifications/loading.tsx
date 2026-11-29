import { DashboardSkeleton } from "@/components/customer/dashboard-skeleton";
import { MobileTabs } from "@/components/customer/mobile-tabs";

export default function Loading() {
  return <div data-customer-alerts>
    <main className="mx-auto max-w-xl bg-[#F3F9FF] px-5 py-5 md:max-w-3xl md:bg-white md:py-10">
      <DashboardSkeleton label="Loading your alerts" card={false}/>
    </main>
    <MobileTabs/>
  </div>;
}
