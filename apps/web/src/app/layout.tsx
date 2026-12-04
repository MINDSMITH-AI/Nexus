import { fontFamily, fontSize, themeCss } from "@nexus/design-system";
import { uiCss } from "@nexus/ui";
import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { ShellScreen } from "@/features/shell/ShellScreen";
import { themeBootScript } from "@/features/shell/model/theme";
import { QueryProvider } from "@/shared/providers/QueryProvider";

const sans = Hanken_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = { title: "Nexus", description: "The software factory" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // data-theme is set by themeBootScript before hydration, hence suppressHydrationWarning.
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <style>{`${themeCss}\n${uiCss}`}</style>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body
        style={{
          margin: 0,
          background: "var(--bg)",
          color: "var(--ink)",
          font: `400 ${fontSize.base}/1.45 ${fontFamily.sans}`,
        }}
      >
        <QueryProvider>
          <ShellScreen>{children}</ShellScreen>
        </QueryProvider>
      </body>
    </html>
  );
}
