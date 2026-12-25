import { z } from "./z";

export const BlockInputSchema = z.object({
    reason: z.string().trim().min(3, "Tell us why you are blocking this number").max(200, "Keep the reason under 200 characters"),
});
