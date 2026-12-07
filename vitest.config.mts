import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
        },
    },
    test: {
        environment: "node",
        include: ["src/**/*.test.ts"],
        coverage: {
            provider: "v8",
            include: ["src/lib/**/*.ts", "src/features/**/*.ts"],
            exclude: ["**/*.test.ts", "**/*.d.ts", "**/types.ts"],
            reporter: ["text", "html", "lcov", "json-summary"],
            thresholds: {
                // Mínimo inicial baseado na suíte atual; só deve subir ao longo do tempo.
                lines: 70,
                statements: 70,
                branches: 70,
                functions: 60,
            },
        },
    },
});
