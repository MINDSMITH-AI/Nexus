import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AuditLogController } from "../hooks/useAuditLogController";
import { AuditLogView } from "./AuditLogView";

const base: AuditLogController = {
  rows: [
    {
      id: "1",
      occurredAt: "2027-01-01T10:00:00.000Z",
      actor: "user:alex",
      action: "project.create",
      resourceType: "project",
      resourceId: "p-1",
      outcome: "DENIED",
      correlationId: "corr-1",
      metadata: {},
    },
  ],
  filter: { actor: "", outcome: "", correlationId: "" },
  setFilter: vi.fn(),
  apply: vi.fn(),
  isFiltered: false,
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
};

describe("AuditLogView", () => {
  it("shows who did what, to which resource, with what outcome", () => {
    render(<AuditLogView {...base} />);
    for (const text of ["user:alex", "project.create", "project p-1", "Denied", "corr-1"])
      expect(screen.getByRole("cell", { name: text })).toBeVisible();
  });

  it("applies the filters on Enter", async () => {
    const apply = vi.fn();
    const setFilter = vi.fn();
    render(<AuditLogView {...base} apply={apply} setFilter={setFilter} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Actor" }), "u{Enter}");
    expect(setFilter).toHaveBeenCalledWith("actor", "u");
    expect(apply).toHaveBeenCalledOnce();
  });

  it("covers loading, empty, filtered-empty, refused and stale", async () => {
    const retry = vi.fn();
    const { rerender } = render(<AuditLogView {...base} rows={[]} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    rerender(<AuditLogView {...base} rows={[]} />);
    expect(screen.getByText("Nothing has been recorded yet.")).toBeVisible();
    rerender(<AuditLogView {...base} rows={[]} isFiltered />);
    expect(screen.getByText("No record matches these filters.")).toBeVisible();
    rerender(<AuditLogView {...base} rows={[]} error="You don't have permission to do this" retry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("permission");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<AuditLogView {...base} isStale error="Down." />);
    expect(screen.getByRole("status")).toHaveTextContent("last records we loaded");
  });
});
