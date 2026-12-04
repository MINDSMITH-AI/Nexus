import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@nexus/contracts", "@nexus/design-system", "@nexus/ui"],
};

export default config;
