import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
import { summarise } from "./activity";

describe("activity details", () => {
    it("uses plain words and hides ids and secrets", () => {
        expect(summarise({ id: "x", technicianId: "abc", pin: "123456", isActive: true, type: "AD_SPEND", partsAmount: 50 })).toBe(
            "active: yes, type: ad spend, parts amount: 50",
        );
        expect(summarise({ technicianId: "abc" })).toBeNull();
    });
    it("shows only what changed", () => {
        expect(summarise({ name: "A", price: 299 }, { name: "A", price: 349 })).toBe("price: 299");
    });
});
