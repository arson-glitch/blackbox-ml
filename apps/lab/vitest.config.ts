import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@lab/kit": here("./src/kit/index.ts"), "@lab/facts": here("./src/generated/facts") } },
  test: { dir: here("../.."), include: ["apps/lab/src/**/*.test.ts", "episodes/*/lab/**/*.test.ts", "packages/schema/src/**/*.test.ts", "video/src/engine/**/*.test.ts"] },
});
