import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { WorkItemsController } from "../hooks/useWorkItemsController";
import type { WorkItemController } from "../hooks/useWorkItemController";
import { stageLine } from "../model/work-item-view";
import { WorkItemDetail } from "./WorkItemDetail";
import { WorkItemsView } from "./WorkItemsView";

const row = {
  id: "a",
  href: "/work-items/a",
  title: "Reject duplicate line numbers",
  riskTier: "R3" as const,
  stage: "plan" as const,
  stageName: "Plan",
  waitsFor: "human" as const,
  owner: "Planner, tech lead",
  age: "38 min",
};

const form: WorkItemsController["form"] = {
  open: false,
  title: "",
  titleError: null,
  projectId: "p1",
  projects: [{ id: "p1", name: "Shop" }],
  riskTier: "R1",
  isSubmitting: false,
  error: null,
  toggle: vi.fn(),
  setTitle: vi.fn(),
  setProjectId: vi.fn(),
  setRiskTier: vi.fn(),
  submit: vi.fn(),
};

const base: WorkItemsController = {
  rows: [row],
  filters: [
    { id: null, label: "All", count: 1, on: true },
    { id: "plan", label: "Plan", count: 1, on: false },
  ],
  hasAny: true,
  isLoading: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
  pickStage: vi.fn(),
  form,
};

describe("WorkItemsView", () => {
  it("lists each item with its risk, stage and owner, linking to the detail", () => {
    render(<WorkItemsView {...base} />);
    const link = screen.getByRole("link", { name: "Reject duplicate line numbers" });
    expect(link).toHaveAttribute("href", "/work-items/a");
    const cells = within(link.closest("tr") as HTMLElement);
    expect(cells.getByText("R3")).toBeInTheDocument();
    expect(cells.getByText("Plan")).toBeInTheDocument();
    expect(cells.getByText("Planner, tech lead")).toBeInTheDocument();
    expect(cells.getByText("38 min")).toBeInTheDocument();
  });

  it("filters by stage with pressed-state chips", async () => {
    const pickStage = vi.fn();
    render(<WorkItemsView {...base} pickStage={pickStage} />);
    const group = screen.getByRole("group", { name: "Filter by stage" });
    expect(within(group).getByRole("button", { name: /All/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(within(group).getByRole("button", { name: /Plan/ }));
    expect(pickStage).toHaveBeenCalledWith("plan");
  });

  it("says it is loading", () => {
    render(<WorkItemsView {...base} isLoading rows={[]} hasAny={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading work items");
  });

  it("shows the error with a retry when nothing has loaded", async () => {
    const retry = vi.fn();
    render(<WorkItemsView {...base} rows={[]} hasAny={false} error="Can't reach the API." retry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the API.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("keeps the last list and says so when a refresh fails", () => {
    render(<WorkItemsView {...base} isStale error="Can't reach the API." />);
    expect(screen.getByRole("status")).toHaveTextContent("Showing the last list we loaded");
    expect(screen.getByRole("link", { name: "Reject duplicate line numbers" })).toBeInTheDocument();
  });

  it("invites the first work item when there is none", () => {
    render(<WorkItemsView {...base} rows={[]} hasAny={false} />);
    expect(screen.getByRole("heading", { name: "No work in the factory yet" })).toBeInTheDocument();
  });

  it("says when a stage filter matches nothing", () => {
    render(<WorkItemsView {...base} rows={[]} />);
    expect(screen.getByText("Nothing is at this stage.")).toBeInTheDocument();
  });

  it("the form ties its title error to the field and submits", async () => {
    const submit = vi.fn();
    render(
      <WorkItemsView
        {...base}
        form={{ ...form, open: true, titleError: "Enter a title to create the work item.", submit }}
      />,
    );
    const title = screen.getByLabelText("Title");
    expect(title).toHaveAccessibleDescription("Enter a title to create the work item.");
    expect(screen.getByLabelText("Project")).toHaveValue("p1");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(submit).toHaveBeenCalledOnce();
  });

  it("asks for a project before offering the form", () => {
    render(<WorkItemsView {...base} form={{ ...form, open: true, projects: [], projectId: "" }} />);
    expect(screen.getByText(/Create a project first/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
  });
});

const gate = { label: "Approve Plan", canReject: false, isDeciding: false, error: null, decide: vi.fn() };

const detail: WorkItemController = {
  gate: null,
  run: null,
  item: row,
  line: stageLine("plan"),
  isLoading: false,
  notFound: false,
  error: null,
  isStale: false,
  retry: vi.fn(),
};

describe("WorkItemDetail", () => {
  it("shows the nine stages and marks the current one", () => {
    render(<WorkItemDetail {...detail} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Reject duplicate line numbers" }),
    ).toBeInTheDocument();
    const steps = screen.getAllByRole("listitem");
    expect(steps).toHaveLength(9);
    expect(steps.filter((s) => s.getAttribute("aria-current") === "step")).toHaveLength(1);
    expect(steps[2]).toHaveTextContent("Plan (current stage)");
    expect(screen.getByText("A person's decision")).toBeInTheDocument();
  });

  it("offers the gate decision, and send back only at acceptance", async () => {
    const decide = vi.fn();
    const { rerender } = render(<WorkItemDetail {...detail} gate={{ ...gate, decide }} />);
    await userEvent.click(screen.getByRole("button", { name: "Approve Plan" }));
    expect(decide).toHaveBeenCalledWith("approve");
    expect(screen.queryByRole("button", { name: "Send back to Build" })).not.toBeInTheDocument();
    rerender(<WorkItemDetail {...detail} gate={{ ...gate, canReject: true, error: "Not yours.", decide }} />);
    await userEvent.click(screen.getByRole("button", { name: "Send back to Build" }));
    expect(decide).toHaveBeenLastCalledWith("reject");
    expect(screen.getByRole("alert")).toHaveTextContent("Not yours.");
    rerender(<WorkItemDetail {...detail} gate={null} />);
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
  });

  it("starts a run at an agent stage and says it was queued", async () => {
    const start = vi.fn();
    const run = { label: "Run Build", isStarting: false, isQueued: false, error: null, start };
    const { rerender } = render(<WorkItemDetail {...detail} run={run} />);
    await userEvent.click(screen.getByRole("button", { name: "Run Build" }));
    expect(start).toHaveBeenCalledOnce();
    rerender(<WorkItemDetail {...detail} run={{ ...run, isQueued: true }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Run queued");
    rerender(<WorkItemDetail {...detail} run={{ ...run, error: "Emergency stop is engaged." }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Emergency stop");
  });

  it("explains a work item that is not there", () => {
    render(<WorkItemDetail {...detail} item={null} line={[]} notFound error="Work item not found" />);
    expect(screen.getByRole("heading", { name: "Work item not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to work items" })).toHaveAttribute("href", "/work-items");
  });

  it("offers a retry on any other failure", async () => {
    const retry = vi.fn();
    render(<WorkItemDetail {...detail} item={null} line={[]} error="Can't reach the API." retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
