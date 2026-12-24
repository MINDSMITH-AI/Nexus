import type { ReactNode } from "react";
import { ShellScreen } from "@/features/shell/ShellScreen";

/** Signed-in area: everything here renders inside the app shell. `/sign-in` sits outside it. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <ShellScreen>{children}</ShellScreen>;
}
