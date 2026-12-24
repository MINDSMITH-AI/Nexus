"use client";

import { WorkItemDetail } from "./components/WorkItemDetail";
import { useWorkItemController } from "./hooks/useWorkItemController";

export function WorkItemScreen({ id }: { id: string }) {
  return <WorkItemDetail {...useWorkItemController(id)} />;
}
