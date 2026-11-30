"use client";

import { StaffLoadError } from "@/components/staff/load-error";

export default function AgentError() {
  return <div className="mx-auto max-w-lg p-4"><StaffLoadError message="Could not load the agent workspace." /></div>;
}
