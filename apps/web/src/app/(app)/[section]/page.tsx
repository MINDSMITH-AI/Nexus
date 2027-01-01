import { notFound } from "next/navigation";
import { NAV_ITEMS } from "@/features/shell/model/nav";

export const dynamicParams = false;

const BUILT = new Set(["repositories", "runs", "audit-log", "inbox", "work-items", "settings"]);

export function generateStaticParams() {
  // Sections with a real screen have their own route folder.
  return NAV_ITEMS.filter((item) => item.slug !== "" && !BUILT.has(item.slug)).map((item) => ({
    section: item.slug,
  }));
}

// Placeholder route: each section gets its real screen in its own feature.
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = NAV_ITEMS.find((i) => i.slug === section);
  if (!item) notFound();
  return <h1>{item.label}</h1>;
}
