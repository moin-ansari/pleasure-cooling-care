import { z } from "./z";

const tier = (name: string) =>
    z.object({
        minJobs: z
            .number({ error: `Enter the jobs needed for ${name}` })
            .int("Whole numbers only")
            .min(1)
            .max(100000),
        minRating: z
            .number({ error: `Enter the rating needed for ${name}` })
            .min(1)
            .max(5),
    });

export const RankSettingsSchema = z
    .object({ silver: tier("Silver"), gold: tier("Gold"), diamond: tier("Diamond") })
    .refine((v) => v.silver.minJobs < v.gold.minJobs && v.gold.minJobs < v.diamond.minJobs, {
        message: "Each rank must need more jobs than the one below it",
        path: ["order"],
    })
    .refine((v) => v.silver.minRating <= v.gold.minRating && v.gold.minRating <= v.diamond.minRating, {
        message: "Each rank must need at least the rating of the one below it",
        path: ["order"],
    });

export const CancelCutoffSchema = z.object({ cancelBlockedFrom: z.enum(["CONFIRMED", "ARRIVING", "WORKING"]) });
