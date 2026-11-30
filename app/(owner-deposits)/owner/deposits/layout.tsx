import type { Viewport } from "next";
import type { ReactNode } from "react";
import { OwnerWorkspaceLayout } from "@/components/owner/workspace-layout";

export const metadata = { robots: { index: false, follow: false } };
export const instant = false;
export const viewport: Viewport = { viewportFit: "cover" };

export default function DepositsLayout({ children }: { children: ReactNode }) {
  return <OwnerWorkspaceLayout allowInactive>{children}</OwnerWorkspaceLayout>;
}
