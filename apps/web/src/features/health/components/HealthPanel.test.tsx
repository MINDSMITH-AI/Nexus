import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { HealthPanel } from "./HealthPanel";

const base = { view: null, isLoading: false, error: null, isStale: false, onRetry: () => undefined };

describe("HealthPanel", () => {
  it("says it is loading", () => {
    render(<HealthPanel {...base} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking the service");
  });

  it("shows the error with a retry when nothing has loaded", async () => {
    const onRetry = vi.fn();
    render(<HealthPanel {...base} error="Can't reach the API." onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the API.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("shows the status and checks, and labels a stale refresh", () => {
    render(
      <HealthPanel
        {...base}
        view={{ label: "All systems working", tone: "ok", checks: ["process: up"] }}
        isStale
        error="Offline."
      />,
    );
    expect(screen.getByRole("heading", { name: "All systems working" })).toBeInTheDocument();
    expect(screen.getByText("process: up")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Showing the last status");
  });
});
