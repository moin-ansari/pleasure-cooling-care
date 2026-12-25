import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Run through `npm run test:flows`, which starts the app and a throwaway database first.
export default defineConfig({
    test: { include: ["tests/flows/**/*.test.ts"], testTimeout: 60000, hookTimeout: 30000 },
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
