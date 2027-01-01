export interface NavItem {
  /** URL segment; empty for the dashboard. */
  slug: string;
  label: string;
  /** Sidebar heading it sits under, as in the Factory design. */
  group?: string;
  /** 16x16 stroke path from the Factory design. */
  icon: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    slug: "inbox",
    label: "Inbox",
    icon: "M2.5 9.5 4 3.5h8l1.5 6v3h-11v-3Zm0 0h3l1 1.5h3l1-1.5h3",
  },
  {
    slug: "",
    label: "Dashboard",
    icon: "M2.5 2.5h4.5v6H2.5zM9 2.5h4.5v3.5H9zM9 8h4.5v5.5H9zM2.5 10.5h4.5v3H2.5z",
  },
  {
    slug: "knowledge",
    label: "Knowledge",
    group: "Define",
    icon: "M3 3.5c2-.8 3.5-.8 5 0v9c-1.5-.8-3-.8-5 0zM13 3.5c-2-.8-3.5-.8-5 0v9c1.5-.8 3-.8 5 0z",
  },
  {
    slug: "work-items",
    label: "Work items",
    group: "Deliver",
    icon: "M3 4h10M3 8h10M3 12h6",
  },
  {
    slug: "runs",
    label: "Runs",
    group: "Deliver",
    icon: "M5 3.5v9l7-4.5z",
  },
  {
    slug: "releases",
    label: "Releases",
    group: "Deliver",
    icon: "M8 2.5l5 2.5-5 2.5L3 5l5-2.5ZM3 8l5 2.5L13 8M3 11l5 2.5 5-2.5",
  },
  {
    slug: "gates",
    label: "Gates",
    group: "Factory",
    icon: "M8 2 3 4v4c0 3 2.2 5 5 6 2.8-1 5-3 5-6V4L8 2Zm-2 6 1.5 1.5 3-3",
  },
  {
    slug: "repositories",
    label: "Repositories",
    group: "Connect",
    icon: "M5 3.5v9M5 6c0 2.5 6 1 6 4M5 3.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4ZM5 14.9a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4ZM11 12.4a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z",
  },
  {
    slug: "runners",
    label: "Runners",
    group: "Connect",
    icon: "M2.5 3.5h11v4h-11zM2.5 9h11v4h-11zM5 5.5h.01M5 11h.01",
  },
  {
    slug: "audit-log",
    label: "Audit log",
    group: "Admin",
    icon: "M4 2.5h5.5L12 5v8.5H4zM6 7.5h4M6 10h4",
  },
  {
    slug: "settings",
    label: "Settings",
    group: "Admin",
    icon: "M3 5h6M12 5h1M3 11h1M7 11h6M10.5 3.5v3M5.5 9.5v3",
  },
];

export const navHref = (item: NavItem) => `/${item.slug}`;

export const isActive = (pathname: string, item: NavItem) =>
  item.slug === ""
    ? pathname === "/"
    : pathname === navHref(item) || pathname.startsWith(`${navHref(item)}/`);

export const titleFor = (pathname: string) =>
  NAV_ITEMS.find((item) => isActive(pathname, item))?.label ?? "Nexus";

/** First and last initial, for the avatar. */
export const initials = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words.at(-1)] : words;
  return picked.map((w) => w?.charAt(0).toUpperCase()).join("") || "?";
};

/** The URL-safe slug the API requires; empty when the name has no a-z or 0-9. */
export const slugFor = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, 63)
    .replace(/-$/, "");
