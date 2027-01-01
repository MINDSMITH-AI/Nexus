import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ShellController } from "../hooks/useShellController";
import { NAV_ITEMS, navHref } from "../model/nav";
import { AppShell } from "./AppShell";

const base: ShellController = {
  title: "Runs",
  nav: NAV_ITEMS.map((i) => ({ ...i, href: navHref(i), active: i.slug === "runs" })),
  userName: "Alfred Paul",
  projects: { items: [], isLoading: false, error: null, isStale: false, retry: vi.fn() },
  theme: "light",
  toggleTheme: vi.fn(),
  signOut: { run: vi.fn(), isPending: false, error: null },
  newProject: {
    open: false,
    name: "",
    error: null,
    isSubmitting: false,
    toggle: vi.fn(),
    setName: vi.fn(),
    submit: vi.fn(),
  },
};

const renderShell = (over: Partial<ShellController> = {}) =>
  render(
    <AppShell {...base} {...over}>
      <h1>Page body</h1>
    </AppShell>,
  );

describe("AppShell", () => {
  it("lists every nav destination and marks the current page", () => {
    renderShell();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((l) => l.textContent),
    ).toEqual([
      "Inbox",
      "Dashboard",
      "Knowledge",
      "Work items",
      "Runs",
      "Releases",
      "Gates",
      "Repositories",
      "Runners",
      "Audit log",
      "Settings",
    ]);
    for (const group of ["Define", "Deliver", "Factory", "Connect", "Admin"])
      expect(within(nav).getByRole("heading", { name: group })).toBeVisible();
    expect(within(nav).getByRole("link", { name: "Runs" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Inbox" })).not.toHaveAttribute("aria-current");
  });

  it("shows who is signed in", () => {
    renderShell();
    expect(screen.getByRole("img", { name: "Signed in as Alfred Paul" })).toHaveTextContent("AP");
  });

  it("makes the skip link the first tab stop and it targets main", async () => {
    renderShell();
    await userEvent.setup().tab();
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
  });

  it("renders page content inside main", () => {
    renderShell();
    expect(within(screen.getByRole("main")).getByRole("heading", { name: "Page body" })).toBeVisible();
  });

  it("toggles the theme from the keyboard and reports state", async () => {
    const toggleTheme = vi.fn();
    renderShell({ theme: "dark", toggleTheme });
    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    button.focus();
    await userEvent.setup().keyboard("{Enter}");
    expect(toggleTheme).toHaveBeenCalledOnce();
  });

  describe("projects section", () => {
    const section = () => screen.getByRole("region", { name: "Projects" });

    it("shows loading", () => {
      renderShell({ projects: { ...base.projects, isLoading: true } });
      expect(within(section()).getByRole("status")).toHaveTextContent("Loading projects");
    });

    it("shows empty", () => {
      renderShell();
      expect(within(section()).getByText("No projects yet.")).toBeVisible();
    });

    it("shows error with a working retry", async () => {
      const retry = vi.fn();
      renderShell({ projects: { ...base.projects, error: "Can't reach the API.", retry } });
      expect(within(section()).getByRole("alert")).toHaveTextContent("Can't reach the API.");
      await userEvent.setup().click(within(section()).getByRole("button", { name: "Retry" }));
      expect(retry).toHaveBeenCalledOnce();
    });

    it("lists projects and flags stale data", () => {
      renderShell({
        projects: {
          ...base.projects,
          isStale: true,
          items: [
            {
              id: "5b0c1d6e-0000-4000-8000-000000000001",
              workspaceId: "5b0c1d6e-0000-4000-8000-000000000002",
              slug: "billing",
              name: "Billing",
              archivedAt: null,
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        },
      });
      expect(within(section()).getByText("Billing")).toBeVisible();
      expect(within(section()).getByRole("status")).toHaveTextContent("refresh failed");
    });
  });

  it("opens the new-project form from the sidebar", async () => {
    const toggle = vi.fn();
    renderShell({ newProject: { ...base.newProject, toggle } });
    await userEvent.click(screen.getByRole("button", { name: "New project" }));
    expect(toggle).toHaveBeenCalledOnce();
  });

  it("submits the new project with Enter and says why it was refused", async () => {
    const submit = vi.fn();
    renderShell({
      newProject: { ...base.newProject, open: true, name: "Billing", error: "Already exists.", submit },
    });
    expect(screen.getByRole("textbox", { name: "Project name" })).toHaveAccessibleDescription(
      "Already exists.",
    );
    await userEvent.type(screen.getByRole("textbox", { name: "Project name" }), "{Enter}");
    expect(submit).toHaveBeenCalledOnce();
  });

  it("signs out from the sidebar, and says why when it fails", async () => {
    const run = vi.fn();
    renderShell({ signOut: { run, isPending: false, error: "Can't reach the API." } });
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the API.");
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(run).toHaveBeenCalledOnce();
  });

  it("blocks a second click while signing out", () => {
    renderShell({ signOut: { run: vi.fn(), isPending: true, error: null } });
    expect(screen.getByRole("button", { name: "Signing out…" })).toBeDisabled();
  });
});
