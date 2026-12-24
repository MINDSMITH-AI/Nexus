import type { Metadata } from "next";
import { WorkItemScreen } from "@/features/work-items/WorkItemScreen";

export const metadata: Metadata = { title: "Work item · Nexus" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkItemScreen id={id} />;
}
