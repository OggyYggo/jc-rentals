import { Suspense, type ReactNode } from "react";
import { agentContext } from "@/lib/agents/context";
import { AgentWorkspace } from "@/components/agents/workspace";
import Loading from "./loading";

export const instant = false;
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

async function ProtectedWorkspace({ children }: { children: ReactNode }) {
  await agentContext();
  return <AgentWorkspace>{children}</AgentWorkspace>;
}

export default function Layout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Loading />}><ProtectedWorkspace>{children}</ProtectedWorkspace></Suspense>;
}
