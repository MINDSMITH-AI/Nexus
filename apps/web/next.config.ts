import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The browser only ever talks to this origin; no CORS on the API (ADR-0005).
  rewrites: () =>
    Promise.resolve([
      { source: "/api/:path*", destination: `${process.env["API_URL"] ?? "http://127.0.0.1:8787"}/:path*` },
    ]),
  transpilePackages: ["@nexus/contracts", "@nexus/design-system", "@nexus/ui"],
};

export default config;
