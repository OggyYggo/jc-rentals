import { DashboardSkeleton } from "@/components/customer/dashboard-skeleton";
import { ContentSkeleton } from "@/components/loading/PageSkeletons";

export default function Loading() {
  return <>
    <div className="md:hidden"><DashboardSkeleton label="Loading your dashboard"/></div>
    <div className="hidden md:block"><ContentSkeleton rows={4}/></div>
  </>;
}
