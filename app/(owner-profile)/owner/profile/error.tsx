"use client";

import { ErrorState } from "@/components/loading/ErrorState";
import { ProfileBack } from "./ui";

export default function OwnerProfileError() {
  return <><ProfileBack home /><ErrorState variant="connection" message="Couldn’t load your owner profile." /></>;
}
