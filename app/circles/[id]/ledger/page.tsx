import type { Metadata } from "next";
import { LedgerView } from "./ledger-view";

// The circle's data loads in the browser after sign-in (RLS decides what each user sees),
// so this auth-gated segment has no server-rendered content to validate.
export const instant = false;
export const metadata: Metadata = { title: "السجل" };

export default function Page() {
  return <LedgerView />;
}
