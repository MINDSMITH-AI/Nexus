import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { InboxController } from "../hooks/useInboxController";
import { InboxView } from "./InboxView";

const item = {
  id: "a",
  title: "Fix cart",
  subject: "job",
  riskTier: "R3" as const,
  age: "1 h",
  expires: "12:30",
  expired: false,
  fields: [["type", "github.push_draft_pr"]] as [string, string][],
  actionHash: "abc123",
};

const base: InboxController = {
  items: [item],
  selected: item,
  select: vi.fn(),
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
  decide: vi.fn(),
  isDeciding: false,
  decisionError: null,
};

describe("InboxView", () => {
  it("shows the exact action and its hash before a decision", async () => {
    const decide = vi.fn();
    render(<InboxView {...base} decide={decide} />);
    expect(screen.getByText("github.push_draft_pr")).toBeVisible();
    expect(screen.getByText("abc123")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await userEvent.click(screen.getByRole("button", { name: "Deny" }));
    expect(decide.mock.calls).toEqual([["approve"], ["deny"]]);
  });

  it("blocks a decision while one is in flight or once expired", () => {
    const { rerender } = render(<InboxView {...base} isDeciding />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    rerender(<InboxView {...base} selected={{ ...item, expired: true }} />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Deny" })).toBeDisabled();
  });

  it("says why a decision was refused", () => {
    render(<InboxView {...base} decisionError="Emergency stop is engaged." />);
    expect(screen.getByRole("alert")).toHaveTextContent("Emergency stop is engaged.");
  });

  it("covers loading, empty, error with retry, and stale", async () => {
    const retry = vi.fn();
    const none = { items: [], selected: null };
    const { rerender } = render(<InboxView {...base} {...none} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    rerender(<InboxView {...base} {...none} />);
    expect(screen.getByText("Nothing is waiting for you.")).toBeVisible();
    rerender(<InboxView {...base} {...none} error="Can't reach the API." retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<InboxView {...base} isStale error="Down." />);
    expect(screen.getByRole("status")).toHaveTextContent("last list we loaded");
  });
});
