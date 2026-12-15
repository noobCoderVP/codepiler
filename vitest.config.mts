import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
    },
    test: {
        include: ["src/**/*.test.{ts,tsx}", "next.config.test.ts"],
        coverage: {
            provider: "v8",
            // logic only: components and pages are checked by running the app
            include: ["src/lib/**", "src/store/**"],
            reporter: ["text-summary", "html"],
            // just under the coverage reached; raise them as it grows
            thresholds: { statements: 80, branches: 74, functions: 77, lines: 82 }
        }
    }
});
