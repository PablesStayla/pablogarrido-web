import path from "node:path";
import type { NextConfig } from "next";
import sharedConfig from "../../next.config";

// Resolve imports and server assets from the monorepo root. Next builds each
// app independently, but both share the validated domain and data modules.
const monorepoRoot = path.resolve(import.meta.dirname, "../..");

const config: NextConfig = {
  ...sharedConfig,
  env: { PEGM_APP: "admin" },
  turbopack: { root: monorepoRoot },
  outputFileTracingRoot: monorepoRoot,
  outputFileTracingIncludes: { "/*": ["../../drizzle/**/*"] },
  async redirects() {
    return [{ source: "/", destination: "/admin", permanent: false }];
  },
};

export default config;
