import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "@/shared/lib/http";
import { createProject, fetchMe, fetchProjects, signOut } from "../api/projects.api";
import { THEME_STORAGE_KEY } from "../model/theme";
import { useShellController } from "./useShellController";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/work-items/42", useRouter: () => ({ replace }) }));
vi.mock("@/shared/lib/http", () => ({
  ApiRequestError: class extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
    ) {
      super(message);
    }
  },
}));
vi.mock("../api/projects.api", () => ({
  shellKeys: { projects: ["p"], me: ["me"] },
  fetchMe: vi.fn(),
  createProject: vi.fn(),
  fetchProjects: vi.fn(),
  signOut: vi.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe("useShellController", () => {
  beforeEach(() => {
    replace.mockClear();
    localStorage.clear();
    delete document.documentElement.dataset["theme"];
    vi.mocked(fetchProjects).mockResolvedValue({ items: [] });
    vi.mocked(fetchMe).mockReset().mockRejectedValue(new Error("unused"));
  });

  it("derives title and active nav from the path", () => {
    const { result } = renderHook(() => useShellController(), { wrapper });
    expect(result.current.title).toBe("Work items");
    expect(result.current.nav.filter((n) => n.active).map((n) => n.label)).toEqual(["Work items"]);
  });

  it("exposes the signed-in person's name once known", async () => {
    vi.mocked(fetchMe).mockResolvedValue({
      user: { id: "u", email: "a@example.test", displayName: "Alfred Paul" },
      workspaceId: "w",
      roles: ["admin"],
      sessionExpiresAt: "2027-01-02T00:00:00.000Z",
    });
    const { result } = renderHook(() => useShellController(), { wrapper });
    expect(result.current.userName).toBeNull();
    await waitFor(() => {
      expect(result.current.userName).toBe("Alfred Paul");
    });
  });

  it("creates a project with a slug from its name, then closes the form", async () => {
    vi.mocked(createProject).mockReset().mockResolvedValue({
      id: "p",
      workspaceId: "w",
      slug: "billing-api",
      name: "Billing API",
      archivedAt: null,
      createdAt: "2027-01-01T00:00:00.000Z",
    });
    const { result } = renderHook(() => useShellController(), { wrapper });
    act(() => {
      result.current.newProject.toggle();
    });
    act(() => {
      result.current.newProject.setName("  Billing API ");
    });
    act(() => {
      result.current.newProject.submit();
    });
    await waitFor(() => {
      expect(result.current.newProject.open).toBe(false);
    });
    expect(vi.mocked(createProject).mock.calls[0]?.[0]).toEqual({ name: "Billing API", slug: "billing-api" });
  });

  it("refuses a name with nothing to make a slug from", () => {
    vi.mocked(createProject).mockReset();
    const { result } = renderHook(() => useShellController(), { wrapper });
    act(() => {
      result.current.newProject.submit();
    });
    expect(result.current.newProject.error).toMatch(/letter or number/);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("adopts the pre-paint theme, then persists and applies a toggle", () => {
    document.documentElement.dataset["theme"] = "dark";
    const { result } = renderHook(() => useShellController(), { wrapper });
    expect(result.current.theme).toBe("dark");
    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.theme).toBe("light");
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("surfaces a project load failure as an error message", async () => {
    vi.mocked(fetchProjects).mockRejectedValue(new Error("Can't reach the API."));
    const { result } = renderHook(() => useShellController(), { wrapper });
    await waitFor(() => {
      expect(result.current.projects.error).toBe("Can't reach the API.");
    });
  });

  it("stays put on a failure that is not about the session", async () => {
    vi.mocked(fetchProjects).mockRejectedValue(new ApiRequestError("Down.", 500, "INTERNAL"));
    const { result } = renderHook(() => useShellController(), { wrapper });
    await waitFor(() => {
      expect(result.current.projects.error).toBe("Down.");
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    ["UNAUTHENTICATED", "/sign-in"],
    ["SESSION_EXPIRED", "/sign-in?reason=expired"],
  ])("sends a person without a session (%s) to %s", async (code, target) => {
    vi.mocked(fetchProjects).mockRejectedValue(new ApiRequestError("Sign in required", 401, code));
    renderHook(() => useShellController(), { wrapper });
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith(target);
    });
  });

  it("signs out, then goes to the sign-in screen", async () => {
    vi.mocked(signOut).mockResolvedValue(null);
    const { result } = renderHook(() => useShellController(), { wrapper });
    act(() => {
      result.current.signOut.run();
    });
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/sign-in");
    });
  });
});
