"use client";

import type { ReactNode } from "react";
import { AppShell } from "./components/AppShell";
import { useShellController } from "./hooks/useShellController";

export function ShellScreen({ children }: { children: ReactNode }) {
  return <AppShell {...useShellController()}>{children}</AppShell>;
}
