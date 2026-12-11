import type { ReactNode } from "react";
import { OwnerWorkspaceLayout } from "@/components/owner/workspace-layout";

export const metadata = { robots: { index: false, follow: false } };
export const instant = false;

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return <OwnerWorkspaceLayout>{children}</OwnerWorkspaceLayout>;
}
