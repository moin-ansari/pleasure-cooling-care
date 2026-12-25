import { describe, expect, it } from "vitest";
import { LedgerFormSchema } from "./finance";
import { RankSettingsSchema } from "./settings";
import { CoAdminUpdateSchema, StoreAlertSchema } from "./stores";
import { PriceChangeSchema, ServiceCreateSchema } from "./service";
import { UpdateTechnicianSchema } from "./technician";

const problem = (r: { success: boolean; error?: { issues: { message: string; path: PropertyKey[] }[] } }) =>
    r.success ? null : `${r.error!.issues[0].path.join(".")}: ${r.error!.issues[0].message}`;

describe("LedgerFormSchema", () => {
    const base = { kind: "PAYMENT", amount: 250.5, direction: "add" as const, note: "" };
    it("keeps a payment positive whatever the hidden direction says", () => {
        expect(LedgerFormSchema.parse({ ...base, direction: "subtract" })).toEqual({ kind: "PAYMENT", amount: 250.5, note: undefined });
    });
    it("turns a correction that lowers the balance into a minus", () => {
        expect(LedgerFormSchema.parse({ ...base, kind: "ADJUSTMENT", direction: "subtract", note: " typo " })).toEqual({
            kind: "ADJUSTMENT",
            amount: -250.5,
            note: "typo",
        });
    });
    it("asks for a reason on a correction, and for an amount above zero", () => {
        expect(problem(LedgerFormSchema.safeParse({ ...base, kind: "ADJUSTMENT", note: "  " }))).toBe("note: Tell us why you are adjusting the balance");
        expect(problem(LedgerFormSchema.safeParse({ ...base, amount: -5 }))).toBe("amount: Enter an amount above zero");
        expect(problem(LedgerFormSchema.safeParse({ ...base, amount: undefined }))).toBe("amount: Enter the amount");
    });
});

describe("optional boxes say what is wrong", () => {
    it("takes an empty or a real phone number", () => {
        expect(StoreAlertSchema.safeParse({ adminAlertPhone: "" }).success).toBe(true);
        expect(StoreAlertSchema.safeParse({ adminAlertPhone: "9876543210" }).success).toBe(true);
        expect(problem(StoreAlertSchema.safeParse({ adminAlertPhone: "12345" }))).toBe("adminAlertPhone: Enter a valid 10 digit mobile number");
    });
    it("takes an empty or a long enough new password", () => {
        const admin = { name: "Asha", isActive: true, storeId: "s" };
        expect(CoAdminUpdateSchema.safeParse({ ...admin, newPassword: "" }).success).toBe(true);
        expect(problem(CoAdminUpdateSchema.safeParse({ ...admin, newPassword: "short" }))).toBe("newPassword: Password must be at least 8 characters");
    });
    it("checks a technician's bank details and PIN only when given", () => {
        const person = { name: "Asha", phone: "9876543210", workEmail: "a@example.com", specializations: [], serviceAreaIds: [], isActive: true };
        const empty = UpdateTechnicianSchema.parse({ ...person, accountNumber: "", ifsc: "", newPin: "" });
        expect([empty.accountNumber, empty.ifsc, empty.newPin]).toEqual([undefined, undefined, undefined]);
        expect(UpdateTechnicianSchema.parse({ ...person, ifsc: "sbin0001234" }).ifsc).toBe("SBIN0001234");
        expect(problem(UpdateTechnicianSchema.safeParse({ ...person, ifsc: "SBIN" }))).toBe("ifsc: IFSC looks wrong (example: SBIN0001234)");
        expect(problem(UpdateTechnicianSchema.safeParse({ ...person, newPin: "12" }))).toBe("newPin: PIN must be 6 to 10 digits");
    });
});

describe("services", () => {
    it("skips empty points", () => {
        const made = ServiceCreateSchema.parse({
            applianceCategory: "AC",
            applianceSubTypes: ["Split"],
            serviceType: "Repair",
            price: 100,
            warrantyDurationDays: 0,
            image: "",
            desc: ["Free visit", " ", ""],
            isActive: true,
        });
        expect(made.desc).toEqual(["Free visit"]);
    });
    it("limits each kind of price change in its own way", () => {
        expect(problem(PriceChangeSchema.safeParse({ action: "changePercent", ids: ["a"], value: 301 }))).toBe("value: At most 300% more");
        expect(problem(PriceChangeSchema.safeParse({ action: "setPrice", ids: ["a"], value: -1 }))).toBe("value: Cannot be negative");
        expect(problem(PriceChangeSchema.safeParse({ action: "changeAmount", ids: ["a"], value: 1.5 }))).toBe("value: Whole rupees only");
    });
});

it("ranks must climb", () => {
    const tier = (minJobs: number, minRating: number) => ({ minJobs, minRating });
    expect(problem(RankSettingsSchema.safeParse({ silver: tier(10, 4), gold: tier(10, 4), diamond: tier(50, 4) }))).toBe(
        "order: Each rank must need more jobs than the one below it",
    );
});
