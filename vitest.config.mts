import { fileURLToPath } from "node:url";
import { coverageConfigDefaults, defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
    },
    test: {
        include: ["src/**/*.test.{ts,tsx}", "packages/*/src/**/*.test.ts", "next.config.test.ts"],
        coverage: {
            provider: "v8",
            // logic only: components and pages are checked by running the app
            include: ["src/lib/**", "src/store/**", "packages/codepiler/src/**"],
            // the CLI's entry only wires run() to the process; the end-to-end test runs it built
            exclude: [...coverageConfigDefaults.exclude, "packages/codepiler/src/cli/main.ts"],
            reporter: ["text-summary", "html"],
            // just under the coverage reached; raise them as it grows
            thresholds: { statements: 80, branches: 74, functions: 77, lines: 82 }
        }
    }
});
