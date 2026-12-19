import { fileURLToPath } from "node:url";
import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/index.ts", "src/core.ts", "src/cli/main.ts"],
    format: "esm",
    platform: "node",
    target: "node22",
    // the package is "type": "module", so plain .js is ESM
    fixedExtension: false,
    // the shared app code under src/lib is bundled; its npm dependencies stay external
    alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) },
    dts: true,
    clean: true
});
