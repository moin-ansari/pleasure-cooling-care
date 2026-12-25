import { describe, expect, it } from "vitest";
import { generateBookingRef, normalizeBookingRef } from "./bookingRef";

describe("normalizeBookingRef", () => {
    it.each(["PCC-AB23CD", "pcc-ab23cd", "pcc ab23cd", "PCCAB23CD", " ab23cd ", "AB23CD"])("reads %s", (typed) =>
        expect(normalizeBookingRef(typed)).toBe("PCC-AB23CD"),
    );
    it("keeps a code that itself starts with PCC", () => expect(normalizeBookingRef("pccab2")).toBe("PCC-PCCAB2"));
    it("leaves a generated reference unchanged", () => {
        const ref = generateBookingRef();
        expect(normalizeBookingRef(ref)).toBe(ref);
    });
});
