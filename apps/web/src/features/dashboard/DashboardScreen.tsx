"use client";

import { DashboardView } from "./components/DashboardView";
import { useDashboardController } from "./hooks/useDashboardController";

export function DashboardScreen() {
  return <DashboardView {...useDashboardController()} />;
}
