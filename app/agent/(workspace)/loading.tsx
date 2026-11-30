import { ContentSkeleton } from "@/components/loading/PageSkeletons";

export default function Loading() {
  return <div className="mx-auto max-w-4xl p-4" aria-busy="true" aria-label="Loading agent workspace"><ContentSkeleton rows={5} /></div>;
}
