"use client";
import { useCircle } from "./circle-shell";
import { FormingView } from "./forming-view";
import { ActiveView } from "./active-view";

export default function CircleDashboard() {
  const { circle } = useCircle();
  return circle.status === "forming" ? <FormingView /> : <ActiveView />;
}
