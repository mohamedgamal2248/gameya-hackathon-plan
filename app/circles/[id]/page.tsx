import type { Metadata } from "next";
import { DashboardView } from "./dashboard-view";

// The circle's data loads in the browser after sign-in (RLS decides what each user sees),
// so this auth-gated segment has no server-rendered content to validate.
export const instant = false;
export const metadata: Metadata = { title: "الجمعية" };

export default function Page() {
  return <DashboardView />;
}
