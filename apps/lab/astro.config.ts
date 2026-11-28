import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Static site served from the root of the org Pages domain.
export default defineConfig({
  site: "https://backtestbureau.github.io",
  output: "static",
  trailingSlash: "ignore",
  integrations: [preact()],
  build: { inlineStylesheets: "auto" },
  vite: {
    resolve: {
      alias: {
        "@lab/kit": here("./src/kit/index.ts"),
        "@lab/facts": here("./src/generated/facts"),
      },
    },
  },
});
