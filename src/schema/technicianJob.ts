import { z } from "./z";

const amount = (label: string) =>
    z
        .number({ error: `Enter ${label}` })
        .int("Whole rupees only")
        .min(0, "Cannot be negative")
        .max(1000000);

export const JobDelaySchema = z.object({ status: z.literal("DELAYED"), reason: z.string().trim().min(3, "Tell us why the job is delayed").max(200) });

export const JobCompleteSchema = z.object({
    status: z.literal("COMPLETED"),
    laborAmount: amount("the service charge"),
    partsAmount: amount("the parts amount"),
    amountCollected: amount("the amount collected"),
    // The customer heard the cost and did not want the repair.
    declined: z.boolean().optional(),
});

// One shape per status a technician can move a job to.
export const JobStatusUpdateSchema = z.discriminatedUnion("status", [
    z.object({ status: z.literal("ARRIVING"), etaMinutes: z.number().int().min(5, "Choose at least 5 minutes").max(480) }),
    z.object({ status: z.literal("WORKING") }),
    JobDelaySchema,
    JobCompleteSchema,
]);

// "I cannot attend this job." The office decides who takes it. Technicians can never cancel.
export const ReassignRequestSchema = z.object({
    reason: z.string().trim().min(3, "Tell the office why you cannot attend").max(200),
});
