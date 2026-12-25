import type { ApplianceCategoryValue } from "@/constants/appliances";

// What a customer can pick when booking a repair, so the technician can bring the right parts.
const PROBLEMS: Record<ApplianceCategoryValue, string[]> = {
    AC: ["Not cooling", "Weak cooling", "Water leaking", "Noise", "Bad smell", "Not turning on", "Remote or display problem"],
    REFRIGERATOR: ["Not cooling", "Weak cooling", "Too much ice", "Water leaking", "Noise", "Door not closing", "Not turning on"],
    WASHING_MACHINE: [
        "Not draining",
        "Not spinning",
        "Water leaking",
        "Noise or shaking",
        "Not filling with water",
        "Door stuck",
        "Not starting or error code",
    ],
    GEYSER: ["Water not heating", "Water leaking", "Electric shock", "Power trips", "Low water flow", "Noise", "Not turning on"],
};
const NOT_SURE = "Not sure";

// A repair is booked for its visit fee, which is part of the final bill. Every other service has a fixed price.
export const isRepair = (serviceType: string): boolean => /\brepair\b/i.test(serviceType);

// Only repairs have a problem to describe. Cleaning, gas refill and installation do not.
export const problemsFor = (category: ApplianceCategoryValue, serviceType: string): string[] =>
    isRepair(serviceType) ? [...PROBLEMS[category], NOT_SURE] : [];

export const MAX_PROBLEM = 200;
export const MAX_PROBLEM_DETAIL = 120;

// "Noise", or "Noise: only at night" when the customer adds something.
export const problemText = (choice: string, detail: string): string => [choice, detail.trim()].filter(Boolean).join(": ");
