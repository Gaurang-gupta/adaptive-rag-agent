import { defineConfig } from "vitest/config";

// Requires: docker compose up -d (Postgres + Qdrant) and a valid GEMINI_API_KEY.
export default defineConfig({
    test: {
        environment: "node",
        include: ["src/**/*.integration.test.ts"],
        testTimeout: 60000
    }
});
