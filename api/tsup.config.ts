import { defineConfig } from "tsup";

// @better-auth/mcp (and its oauth-provider) sit in api/node_modules in
// the lockfile tree, outside /app/dist's resolution path in the Docker
// runtime image — bundle them so dist/index.mjs is self-contained for
// those imports. Everything else stays external (hoisted at /app).
export default defineConfig({
  entry: ["src/index.ts"],
  outDir: "dist",
  format: ["esm"],
  noExternal: ["@better-auth/mcp", "@better-auth/oauth-provider"],
});
