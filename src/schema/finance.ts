import { z } from "./z";

const money = (label: string) =>
    z
        .number({ error: `Enter ${label}` })
        .finite()
        .multipleOf(0.01, "At most 2 decimal places");

export const ExpenseInputSchema = z.object({
    category: z.string().trim().min(2, "Enter a category").max(60),
    amount: money("the amount").gt(0, "Enter an amount above zero").max(10000000),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
    note: z.string().trim().max(200).optional(),
    type: z.enum(["EXPENSE", "AD_SPEND"]),
    technicianId: z.string().optional(),
    bookingRef: z.string().trim().max(20).optional(),
});

// What the office types in for a payment or a correction: always a positive amount, and for a correction which way it goes.
export const LedgerFormSchema = z
    .object({
        kind: z.string().min(1),
        amount: money("the amount").gt(0, "Enter an amount above zero"),
        direction: z.enum(["add", "subtract"]),
        note: z.string().trim().max(200),
    })
    .refine((v) => v.kind !== "ADJUSTMENT" || v.note !== "", { message: "Tell us why you are adjusting the balance", path: ["note"] })
    .transform(({ kind, amount, direction, note }) => ({
        kind,
        amount: kind === "ADJUSTMENT" && direction === "subtract" ? -amount : amount,
        note: note || undefined,
    }));

export const SettlementInputSchema = z.object({
    kind: z.enum(["OFFICE_PAYMENT", "PAYOUT", "ADJUSTMENT"]),
    // Payments are entered as a positive number. An adjustment may be positive (technician owes more) or negative.
    amount: money("the amount").refine((v) => v !== 0, "Amount cannot be zero"),
    note: z.string().trim().max(200).optional(),
});

export const AmountsCorrectionSchema = z.object({
    laborAmount: z.number({ error: "Enter the service charge" }).int("Whole rupees only").min(0).max(1000000),
    partsAmount: z.number({ error: "Enter the parts amount" }).int("Whole rupees only").min(0).max(1000000),
    amountCollected: z.number({ error: "Enter the cash collected" }).int("Whole rupees only").min(0).max(1000000),
    note: z.string().trim().min(3, "Tell us why the amounts are being corrected").max(200),
});
