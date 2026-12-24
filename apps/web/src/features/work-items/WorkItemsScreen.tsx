"use client";

import { WorkItemsView } from "./components/WorkItemsView";
import { useWorkItemsController } from "./hooks/useWorkItemsController";

export function WorkItemsScreen() {
  return <WorkItemsView {...useWorkItemsController()} />;
}
