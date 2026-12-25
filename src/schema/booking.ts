import { z } from "./z";
import { MAX_QTY_PER_LINE, MAX_TOTAL_UNITS, TIME_SLOTS } from "@/constants/booking";
import { MAX_PROBLEM } from "@/constants/problems";

// What is wrong with the appliance, in the customer's words.
const problem = z.string().trim().max(MAX_PROBLEM, "Please describe the problem in fewer words").optional();

export const BookingInputSchema = z.object({
    customerName: z.string().trim().min(2, "Enter your name").max(80),
    mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit mobile number"),
    serviceId: z.string().min(1, "Choose a service"),
    serviceAreaId: z.string().min(1, "Choose your district"),
    town: z.string().trim().min(2, "Enter your town or village").max(80),
    pincode: z.string().regex(/^[1-9]\d{5}$/, "Enter a valid 6 digit pincode"),
    streetAddress: z.string().trim().min(5, "Enter your street or landmark").max(200),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
    time: z.enum(TIME_SLOTS, { error: "Choose a time" }),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    utmSource: z.string().max(100).optional(),
    utmMedium: z.string().max(100).optional(),
    utmCampaign: z.string().max(100).optional(),
    clickId: z.string().max(200).optional(),
    idempotencyKey: z.string().min(8).max(100).optional(),
    problem,
});

export const BookingBatchInputSchema = BookingInputSchema.omit({ serviceId: true, problem: true })
    .extend({
        items: z
            .array(z.object({ serviceId: z.string().min(1), qty: z.number().int().min(1).max(MAX_QTY_PER_LINE), problem }))
            .min(1, "Your cart is empty")
            .max(10, "Too many different items in one order"),
    })
    .refine((v) => v.items.reduce((n, i) => n + i.qty, 0) <= MAX_TOTAL_UNITS, {
        message: `An order can have at most ${MAX_TOTAL_UNITS} units in total`,
        path: ["items"],
    });

export const TrackInputSchema = z.object({
    mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit mobile number"),
});

// Move the visit. Needs the booking reference, the same as cancelling.
export const RescheduleInputSchema = z.object({
    bookingRef: z.string().trim().min(6, "Enter your booking reference, like PCC-AB12CD").max(20),
    bookingId: z.string().max(40).optional(),
    mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit mobile number"),
    date: BookingInputSchema.shape.date,
    time: BookingInputSchema.shape.time,
});

export const CancelInputSchema = z.object({
    bookingRef: z.string().trim().min(6, "Enter your booking reference, like PCC-AB12CD").max(20),
    // The booking picked on the tracking page. Stops a reference for one booking from acting on another.
    bookingId: z.string().max(40).optional(),
    mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit mobile number"),
    reason: z.string().trim().max(200).optional(),
});
