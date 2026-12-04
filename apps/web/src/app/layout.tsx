import { fontFamily, fontSize, themeCss } from "@nexus/design-system";
import { uiCss } from "@nexus/ui";
import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { QueryProvider } from "@/shared/providers/QueryProvider";

const sans = Hanken_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = { title: "Nexus", description: "The software factory" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <head>
        <style>{`${themeCss}\n${uiCss}`}</style>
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
          <main>{children}</main>
        </QueryProvider>
      </body>
    </html>
  );
}
