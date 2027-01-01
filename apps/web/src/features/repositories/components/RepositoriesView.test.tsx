import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RepositoriesController } from "../hooks/useRepositoriesController";
import { RepositoriesView } from "./RepositoriesView";

const base: RepositoriesController = {
  account: "acme",
  rows: [{ id: 1, fullName: "acme/web", private: true, defaultBranch: "main", projectId: null }],
  projects: [{ id: "p1", name: "Shop" }],
  bind: vi.fn(),
  isBinding: false,
  bindError: null,
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
};

describe("RepositoriesView", () => {
  it("binds a repository to the chosen project", async () => {
    const bind = vi.fn();
    render(<RepositoriesView {...base} bind={bind} />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Project for acme/web" }), "p1");
    expect(bind).toHaveBeenCalledWith(1, "p1");
  });

  it("says how to connect when nothing is linked", () => {
    render(<RepositoriesView {...base} account={null} rows={[]} />);
    expect(screen.getByText("GitHub is not connected.")).toBeVisible();
  });

  it("covers loading, error with retry, refused binding and stale", async () => {
    const retry = vi.fn();
    const none = { account: null, rows: [] };
    const { rerender } = render(<RepositoriesView {...base} {...none} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    rerender(<RepositoriesView {...base} {...none} error="Down." retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<RepositoriesView {...base} bindError="Project is archived." />);
    expect(screen.getByRole("alert")).toHaveTextContent("archived");
    rerender(<RepositoriesView {...base} isStale error="Down." />);
    expect(screen.getByRole("status")).toHaveTextContent("last list we loaded");
  });
});
