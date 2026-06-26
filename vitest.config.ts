import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@clocktower/shared": fileURLToPath(new URL("./packages/shared/src/index.ts", import.meta.url)),
      "@clocktower/rules-engine": fileURLToPath(new URL("./packages/rules-engine/src/index.ts", import.meta.url)),
      "@clocktower/storyteller-actions": fileURLToPath(
        new URL("./packages/storyteller-actions/src/index.ts", import.meta.url)
      ),
      "@clocktower/ai-agent": fileURLToPath(new URL("./packages/ai-agent/src/index.ts", import.meta.url)),
      "@clocktower/orchestrator": fileURLToPath(new URL("./packages/orchestrator/src/index.ts", import.meta.url)),
      "@clocktower/content": fileURLToPath(new URL("./packages/content/src/index.ts", import.meta.url))
    }
  },
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
    globals: true
  }
});
