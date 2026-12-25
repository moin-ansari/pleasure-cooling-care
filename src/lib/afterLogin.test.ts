import { describe, expect, it } from "vitest";
import { afterLogin } from "./afterLogin";

describe("where a login leads", () => {
    it("goes back to the page that was asked for", () => {
        expect(afterLogin("/admin/bookings/abc-1", "/admin")).toBe("/admin/bookings/abc-1");
        expect(afterLogin("/technician/earnings", "/technician")).toBe("/technician/earnings");
    });

    it("never leaves the person's own portal", () => {
        const bad = [
            "https://evil.example",
            "//evil.example",
            "/admin//evil.example",
            "/administrator",
            "/admin/../home",
            "/technician/jobs/1",
            "",
            null,
            undefined,
            ["/admin/x"],
        ];
        for (const wanted of bad) expect(afterLogin(wanted, "/admin")).toBe("/admin");
        expect(afterLogin("/technician/login", "/technician")).toBe("/technician");
    });
});
