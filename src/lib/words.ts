import { CATEGORY_LABELS, type ApplianceCategoryValue } from "@/constants/appliances";

// How times, places and services are written, so every screen says them the same way.

// "04:00 PM" -> "4:00 pm", the same style as every other time in the app.
export const slotLabel = (slot: string): string => slot.replace(/^0/, "").toLowerCase();

// "Izatnagar, Bareilly", or just "Bareilly" when the town is the city itself.
export const placeLabel = (town: string, district: string): string =>
    town.trim().toLowerCase() === district.trim().toLowerCase() ? district : `${town}, ${district}`;

const NAMES_IN_USE: Record<ApplianceCategoryValue, RegExp> = {
    AC: /\b(ac|air conditioner)\b/i,
    REFRIGERATOR: /\b(refrigerator|fridge)\b/i,
    WASHING_MACHINE: /\b(washing machine|washer)\b/i,
    GEYSER: /\bgeyser\b/i,
};

// "AC Repair", "AC Repair (Split)" or "Gas leak fix & refill (Air Conditioner)": the appliance is added only when the
// name of the service does not say it already.
export function serviceLabel(serviceType: string, category: ApplianceCategoryValue, subType?: string): string {
    const extra = [NAMES_IN_USE[category].test(serviceType) ? "" : CATEGORY_LABELS[category], subType ?? ""].filter(Boolean).join(", ");
    return extra ? `${serviceType} (${extra})` : serviceType;
}

// 45 -> "45 min", 60 -> "1 hr", 90 -> "1 hr 30 min"
export function durationLabel(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return [hours ? `${hours} hr` : "", rest ? `${rest} min` : ""].filter(Boolean).join(" ");
}

// The time of a service sold for several types: one time when they agree, else shortest to longest. Empty when none is set.
export function durationRange(list: number[]): string {
    const set = list.filter((m) => m > 0);
    if (set.length === 0) return "";
    const [min, max] = [Math.min(...set), Math.max(...set)];
    return min === max ? durationLabel(min) : `${durationLabel(min)} to ${durationLabel(max)}`;
}
