import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.setEntryPoint("src/index.ts");
Config.setChromiumOpenGlRenderer("angle");
Config.setVideoImageFormat("png");
Config.setPixelFormat("yuv420p");
Config.setCodec("h264");
Config.setCrf(16);

// Per-episode custom scenes live in ../episodes/<slug>/scenes and import the
// engine as "@engine".
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: {
      ...(config.resolve?.alias as Record<string, string> | undefined),
      "@engine": path.join(process.cwd(), "src/engine/index.ts"),
    },
  },
}));
