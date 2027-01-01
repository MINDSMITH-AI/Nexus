"use client";

import { RunsView } from "./components/RunsView";
import { useRunsController } from "./hooks/useRunsController";

export function RunsScreen() {
  return <RunsView {...useRunsController()} />;
}
