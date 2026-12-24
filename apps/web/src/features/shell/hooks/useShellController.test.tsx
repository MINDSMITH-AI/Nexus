import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchProjects } from "../api/projects.api";
import { THEME_STORAGE_KEY } from "../model/theme";
import { useShellController } from "./useShellController";

vi.mock("next/navigation", () => ({ usePathname: () => "/work-items/42" }));
vi.mock("../api/projects.api", () => ({ shellKeys: { projects: ["p"] }, fetchProjects: vi.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe("useShellController", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset["theme"];
    vi.mocked(fetchProjects).mockResolvedValue({ items: [] });
  });

  it("derives title and active nav from the path", () => {
    const { result } = renderHook(() => useShellController(), { wrapper });
    expect(result.current.title).toBe("Work items");
    expect(result.current.nav.filter((n) => n.active).map((n) => n.label)).toEqual(["Work items"]);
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
});
