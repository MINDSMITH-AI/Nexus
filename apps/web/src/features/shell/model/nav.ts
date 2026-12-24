export interface NavItem {
  /** URL segment; empty for the dashboard. */
  slug: string;
  label: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { slug: "", label: "Dashboard" },
  { slug: "work-items", label: "Work items" },
  { slug: "inbox", label: "Inbox" },
  { slug: "runs", label: "Runs" },
  { slug: "gates", label: "Gates" },
  { slug: "repositories", label: "Repositories" },
  { slug: "runners", label: "Runners" },
  { slug: "releases", label: "Releases" },
  { slug: "knowledge", label: "Knowledge" },
  { slug: "audit-log", label: "Audit log" },
  { slug: "settings", label: "Settings" },
];

export const navHref = (item: NavItem) => `/${item.slug}`;

export const isActive = (pathname: string, item: NavItem) =>
  item.slug === ""
    ? pathname === "/"
    : pathname === navHref(item) || pathname.startsWith(`${navHref(item)}/`);

export const titleFor = (pathname: string) =>
  NAV_ITEMS.find((item) => isActive(pathname, item))?.label ?? "Nexus";
