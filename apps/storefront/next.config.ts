import path from "node:path"
import type { NextConfig } from "next"

const config: NextConfig = {
  // The Docker image needs a self-contained server; everywhere else `next start` runs the normal build.
  ...(process.env.STANDALONE ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "../..") } : {}),
  // Our own package, written in TypeScript.
  transpilePackages: ["@acme/map-pin"],
  poweredByHeader: false,
  // The rules for this project are in the AGENTS.md at the top of the repository.
  agentRules: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }]
  },
}

export default config
