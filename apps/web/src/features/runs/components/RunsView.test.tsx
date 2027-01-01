import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RunsController } from "../hooks/useRunsController";
import { RunsView } from "./RunsView";

const row = {
  id: "r1",
  href: "/work-items/w1",
  title: "Export as CSV",
  kind: "build" as const,
  state: "queued" as const,
  error: null,
  createdAt: "2027-01-01T10:00:00.000Z",
  canCancel: true,
};
const base: RunsController = {
  rows: [row],
  cancel: vi.fn(),
  isCancelling: false,
  cancelError: null,
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
};

describe("RunsView", () => {
  it("links each run to its work item and cancels an active one", async () => {
    const cancel = vi.fn();
    render(<RunsView {...base} cancel={cancel} />);
    expect(screen.getByRole("link", { name: "Export as CSV" })).toHaveAttribute("href", "/work-items/w1");
    await userEvent.click(screen.getByRole("button", { name: "Cancel build of Export as CSV" }));
    expect(cancel).toHaveBeenCalledWith("r1");
  });

  it("shows why a run failed and offers no cancel for a finished one", () => {
    render(
      <RunsView {...base} rows={[{ ...row, state: "failed", canCancel: false, error: "Over budget." }]} />,
    );
    expect(screen.getByText("Over budget.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Cancel/ })).not.toBeInTheDocument();
  });

  it("covers loading, empty, error with retry, and stale", async () => {
    const retry = vi.fn();
    const { rerender } = render(<RunsView {...base} rows={[]} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    rerender(<RunsView {...base} rows={[]} />);
    expect(screen.getByText("No runs yet.")).toBeVisible();
    rerender(<RunsView {...base} rows={[]} error="Down." retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<RunsView {...base} isStale error="Down." />);
    expect(screen.getByRole("status")).toHaveTextContent("last runs we loaded");
  });
});
