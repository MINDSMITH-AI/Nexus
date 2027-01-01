import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DashboardController } from "../hooks/useDashboardController";
import { toDashboard } from "../model/dashboard-view";
import { DashboardView } from "./DashboardView";

const base: DashboardController = {
  ...toDashboard([
    {
      id: "1",
      workspaceId: "w",
      projectId: "p",
      title: "Export as CSV",
      riskTier: "R2",
      stage: "plan",
      createdAt: "2027-01-01T00:00:00.000Z",
    },
  ]),
  hasAny: true,
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
  spend: { spent: "$1.00", cap: "$20.00" },
};

describe("DashboardView", () => {
  it("shows the numbers, today's spend and the line with linked items", () => {
    render(<DashboardView {...base} />);
    expect(screen.getByText("Needs a person").nextSibling).toHaveTextContent("1");
    expect(screen.getByText("Spent today").nextSibling).toHaveTextContent("$1.00of $20.00");
    const line = screen.getByRole("region", { name: "Line" });
    expect(within(line).getByRole("link", { name: "Export as CSV" })).toHaveAttribute(
      "href",
      "/work-items/1",
    );
  });

  it("does not invent a spend figure when budget is unknown", () => {
    render(<DashboardView {...base} spend={null} />);
    expect(screen.getByText("Spent today").nextSibling).toHaveTextContent("Not available");
  });

  it("says loading, and shows no numbers yet", () => {
    render(<DashboardView {...base} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByText("Needs a person")).not.toBeInTheDocument();
  });

  it("shows an error with a working retry instead of zeros", async () => {
    const retry = vi.fn();
    render(<DashboardView {...base} hasAny={false} error="Can't reach the API." retry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the API.");
    expect(screen.queryByText("Needs a person")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("flags stale data, and points to work items when there are none", () => {
    const { rerender } = render(<DashboardView {...base} isStale error="Down." />);
    expect(screen.getByRole("status")).toHaveTextContent("last data we loaded");
    rerender(<DashboardView {...base} {...toDashboard([])} hasAny={false} />);
    expect(screen.getByRole("link", { name: "Create the first work item" })).toHaveAttribute(
      "href",
      "/work-items",
    );
  });
});
