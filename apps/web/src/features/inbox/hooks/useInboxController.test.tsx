import type { Approval } from "@nexus/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { decideApproval, fetchPendingApprovals } from "../api/inbox.api";
import { useInboxController } from "./useInboxController";

vi.mock("../api/inbox.api", () => ({
  inboxKeys: { pending: ["inbox"] },
  fetchPendingApprovals: vi.fn(),
  decideApproval: vi.fn(),
}));

const approval = (id: string): Approval => ({
  id,
  projectId: "p",
  subjectType: "job",
  subjectId: "s",
  riskTier: "R1",
  status: "PENDING",
  action: { type: id },
  actionHash: id.repeat(64),
  createdAt: "2027-01-01T00:00:00.000Z",
  expiresAt: "2999-01-01T00:00:00.000Z",
  decidedAt: null,
  decidedBy: null,
  error: null,
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe("useInboxController", () => {
  it("sends the decision with the id and hash of the selected approval", async () => {
    vi.mocked(fetchPendingApprovals).mockResolvedValue({ items: [approval("a"), approval("b")] });
    vi.mocked(decideApproval).mockResolvedValue(approval("b"));
    const { result } = renderHook(() => useInboxController(), { wrapper });
    await waitFor(() => {
      expect(result.current.selected?.id).toBe("a");
    });
    act(() => {
      result.current.select("b");
    });
    act(() => {
      result.current.decide("deny");
    });
    await waitFor(() => {
      expect(vi.mocked(decideApproval).mock.calls[0]?.[0]).toEqual({
        id: "b",
        decision: "deny",
        actionHash: "b".repeat(64),
      });
    });
  });
});
