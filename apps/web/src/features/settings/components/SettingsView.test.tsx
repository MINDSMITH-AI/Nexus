import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { SettingsController } from "../hooks/useSettingsController";
import { SettingsView } from "./SettingsView";

const view: NonNullable<SettingsController["view"]> = {
  stopped: false,
  stopLabel: "Off",
  stopDetail: "Work runs normally.",
  cap: "25.00",
  spent: "$3.50",
  remaining: "$21.50",
  exhausted: false,
  resets: "Resets at 00:00 (UTC)",
};
const stop: SettingsController["stop"] = {
  confirming: false,
  isPending: false,
  error: null,
  ask: vi.fn(),
  cancel: vi.fn(),
  engage: vi.fn(),
  release: vi.fn(),
};
const budget: SettingsController["budget"] = {
  value: "25.00",
  dirty: false,
  fieldError: null,
  isPending: false,
  error: null,
  change: vi.fn(),
  save: vi.fn(),
};
const base: SettingsController = {
  view,
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
  stop,
  budget,
};

describe("SettingsView", () => {
  it("engaging the stop asks first, then needs a second, explicit click", async () => {
    const ask = vi.fn();
    const { rerender } = render(<SettingsView {...base} stop={{ ...stop, ask }} />);
    await userEvent.click(screen.getByRole("button", { name: "Engage emergency stop…" }));
    expect(ask).toHaveBeenCalledOnce();

    const engage = vi.fn();
    const cancel = vi.fn();
    rerender(<SettingsView {...base} stop={{ ...stop, confirming: true, engage, cancel }} />);
    const dialog = screen.getByRole("alertdialog", { name: "Stop the factory now?" });
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole("button", { name: "Engage emergency stop" }));
    expect(engage).toHaveBeenCalledOnce();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("an engaged stop shows its state and releases in one click", async () => {
    const release = vi.fn();
    render(
      <SettingsView
        {...base}
        view={{ ...view, stopped: true, stopLabel: "Engaged", stopDetail: "Nothing new can start." }}
        stop={{ ...stop, release }}
      />,
    );
    const panel = screen.getByRole("region", { name: "Emergency stop" });
    expect(within(panel).getByText("Engaged")).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: "Release emergency stop" }));
    expect(release).toHaveBeenCalledOnce();
  });

  it("shows why a change was refused", () => {
    render(<SettingsView {...base} stop={{ ...stop, error: "You don't have permission to do this" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("permission");
  });

  it("the budget saves only when changed, and ties a bad amount to the field", async () => {
    const save = vi.fn();
    const { rerender } = render(<SettingsView {...base} budget={{ ...budget, save }} />);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByText(/\$21.50 left today/)).toBeInTheDocument();

    rerender(
      <SettingsView
        {...base}
        budget={{ ...budget, save, value: "abc", dirty: true, fieldError: "Enter an amount from 0.01." }}
      />,
    );
    expect(screen.getByLabelText("Daily cap, US dollars")).toHaveAccessibleDescription(
      "Enter an amount from 0.01.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledOnce();
  });

  it("says when today's budget is used up", () => {
    render(<SettingsView {...base} view={{ ...view, exhausted: true }} />);
    expect(screen.getByRole("status")).toHaveTextContent("budget is used up");
  });

  it("covers loading, a failed load with retry, and a stale refresh", async () => {
    const retry = vi.fn();
    const { rerender } = render(<SettingsView {...base} view={null} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading settings");
    rerender(<SettingsView {...base} view={null} error="Can't reach the API." retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<SettingsView {...base} isStale error="Can't reach the API." />);
    expect(screen.getByRole("status")).toHaveTextContent("Showing the last settings we loaded");
  });
});
