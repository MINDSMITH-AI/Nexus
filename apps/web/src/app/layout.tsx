import type { Metadata } from "next";
import type { ReactNode } from "react";
import { QueryProvider } from "@/shared/providers/QueryProvider";

export const metadata: Metadata = { title: "Nexus", description: "The software factory" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <main>{children}</main>
        </QueryProvider>
      </body>
    </html>
  );
}
