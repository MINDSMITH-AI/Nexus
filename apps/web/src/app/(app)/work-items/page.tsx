import type { Metadata } from "next";
import { WorkItemsScreen } from "@/features/work-items/WorkItemsScreen";

export const metadata: Metadata = { title: "Work items · Nexus" };

export default function Page() {
  return <WorkItemsScreen />;
}
