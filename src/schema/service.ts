import { z } from "./z";
import { APPLIANCE_CATEGORIES, SUB_TYPES } from "@/constants/appliances";

// Boxes left empty are skipped.
const points = z
    .array(z.string().trim().max(300))
    .transform((list) => list.filter(Boolean))
    .refine((list) => list.length <= 10, "At most 10 points");

// Left out by an older caller: the saved time stays as it is.
const minutes = z.number().int("Whole minutes only").min(0, "Cannot be negative").max(1440, "At most 24 hours").optional();

export const ServiceInputSchema = z
    .object({
        applianceCategory: z.enum(APPLIANCE_CATEGORIES),
        applianceSubType: z.string().min(1, "Choose a type"),
        serviceType: z.string().trim().min(2, "Enter a service name").max(80),
        price: z.number({ error: "Enter a price" }).int("Whole rupees only").min(0).max(1000000),
        warrantyDurationDays: z.number({ error: "Enter days (0 for none)" }).int("Whole days only").min(0).max(3650),
        durationMinutes: minutes,
        image: z
            .string()
            .trim()
            .max(500)
            .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Use a path like /image.jpg or an https link"),
        desc: points,
        isActive: z.boolean(),
    })
    .refine((v) => SUB_TYPES[v.applianceCategory].includes(v.applianceSubType), {
        message: "Not a valid type for this appliance",
        path: ["applianceSubType"],
    });

// Creating: the same service can be made for several types of the appliance at once (for example Split and Window).
export const ServiceCreateSchema = z
    .object({
        applianceCategory: z.enum(APPLIANCE_CATEGORIES),
        applianceSubTypes: z.array(z.string().min(1)).min(1, "Choose at least one type").max(10),
        serviceType: z.string().trim().min(2, "Enter a service name").max(80),
        price: z.number({ error: "Enter a price" }).int("Whole rupees only").min(0).max(1000000),
        warrantyDurationDays: z.number({ error: "Enter days (0 for none)" }).int("Whole days only").min(0).max(3650),
        durationMinutes: minutes,
        image: z
            .string()
            .trim()
            .max(500)
            .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Use a path like /image.jpg or an https link"),
        desc: points,
        isActive: z.boolean(),
    })
    .refine((v) => v.applianceSubTypes.every((t) => SUB_TYPES[v.applianceCategory].includes(t)), {
        message: "Not a valid type for this appliance",
        path: ["applianceSubTypes"],
    });

// Quick edits from the list: any of these, nothing else.
const price = z.number({ error: "Enter a price" }).int("Whole rupees only").min(0).max(1000000);
const days = z.number({ error: "Enter days (0 for none)" }).int("Whole days only").min(0).max(3650);

export const QuickEditSchema = z.object({ price, warrantyDurationDays: days });

export const ServicePatchSchema = z
    .object({
        price: price.optional(),
        warrantyDurationDays: days.optional(),
        isActive: z.boolean().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, "Nothing to change");

const ids = z.array(z.string().min(1)).min(1).max(100);

const priceChanges = [
    z.object({
        action: z.literal("setPrice"),
        ids,
        value: z.number({ error: "Enter a price" }).int("Whole rupees only").min(0, "Cannot be negative").max(1000000),
    }),
    // Percent: 10 raises prices by 10%, -10 lowers them. Amount: rupees added or taken off.
    z.object({
        action: z.literal("changePercent"),
        ids,
        value: z.number({ error: "Enter a percentage" }).min(-90, "At most 90% off").max(300, "At most 300% more"),
    }),
    z.object({
        action: z.literal("changeAmount"),
        ids,
        value: z.number({ error: "Enter an amount" }).int("Whole rupees only").min(-100000).max(100000),
    }),
] as const;

export const PriceChangeSchema = z.discriminatedUnion("action", priceChanges);

export const BulkServiceSchema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("show"), ids }),
    z.object({ action: z.literal("hide"), ids }),
    ...priceChanges,
]);

export type BulkServiceInput = z.infer<typeof BulkServiceSchema>;

// New price after a bulk change. Whole rupees, never below zero. Kept here so it can be unit tested.
export function bulkPrice(current: number, action: BulkServiceInput["action"], value: number): number {
    const next = action === "setPrice" ? value : action === "changePercent" ? Math.round(current * (1 + value / 100)) : current + value;
    return Math.max(0, Math.min(1000000, next));
}
