import { z } from "./z";

export const ReviewInputSchema = z.object({
    bookingRef: z.string().trim().min(6, "Enter your booking reference, like PCC-AB12CD").max(20),
    // The booking picked on the tracking page. Stops a reference for one booking from acting on another.
    bookingId: z.string().max(40).optional(),
    mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit mobile number"),
    rating: z.number({ error: "Choose a rating" }).int().min(1, "Choose a rating").max(5, "Choose a rating"),
    comment: z.string().trim().max(500, "Keep the review under 500 characters").optional(),
});

export const ReviewVisibilitySchema = z.object({ isPublic: z.boolean() });
