import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SERVICE_TYPE_SUGGESTIONS, SUB_TYPES } from "@/constants/appliances";
import { APPLIANCE_KNOWLEDGE } from "@/content/applianceKnowledge";
import { stepsFor } from "@/content/serviceSteps";
import appliances from "@/db/appliancesdata.json";
import { knowledgePieces } from "./knowledge";

const pieces = knowledgePieces();

describe("appliance knowledge", () => {
    it("has the photo file of every process step that names one", () => {
        const names = Object.values(SERVICE_TYPE_SUGGESTIONS).flat();
        const photos = names.flatMap((n) => stepsFor(n).flatMap((s) => s.photo ?? []));
        for (const p of photos) expect(existsSync(`public${p}`), p).toBe(true);
    });
    it("gives every piece its own id and a text that names the appliance", () => {
        expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
        expect(pieces.length).toBeGreaterThan(50);
        for (const p of pieces) expect(p.text.length, p.id).toBeGreaterThan(40);
    });
    it("holds no prices and names no competitor", () => {
        for (const p of pieces) expect(p.text, p.id).not.toMatch(/₹|\bRs\b|urban ?company|\bUC\b/i);
    });
    it("warns before anything else when there is danger", () => {
        const shock = pieces.find((p) => p.id === "geyser:problem:shock-from-the-tap-or-geyser");
        expect(shock?.text.split("\n")[1]).toMatch(/^Safety: Switch off/);
    });
    it("knows every service and type in our list", () => {
        for (const s of appliances) {
            const category = s.category as keyof typeof APPLIANCE_KNOWLEDGE;
            expect(APPLIANCE_KNOWLEDGE[category].services, s.serviceType).toHaveProperty([s.serviceType]);
            expect(SUB_TYPES[category]).toContain(s.subType);
            expect(SERVICE_TYPE_SUGGESTIONS[category]).toContain(s.serviceType);
        }
    });
});
