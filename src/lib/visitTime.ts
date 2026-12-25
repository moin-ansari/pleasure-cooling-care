import { MAX_BOOKING_DAYS_AHEAD, MIN_LEAD_MINUTES } from "@/constants/booking";
import { addDaysToDateString, istDateString, istMinutesOfDay, slotToMinutes } from "@/lib/time";

export const VISIT_DAY_ERROR = `Choose a date within the next ${MAX_BOOKING_DAYS_AHEAD} days`;

// The booking forms and the server both use these, so a customer hears about a wrong date before the last step.
export function isVisitDay(date: string): boolean {
    const today = istDateString();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today && date <= addDaysToDateString(today, MAX_BOOKING_DAYS_AHEAD);
}

// A slot for today must still be about an hour away.
export const isSlotOpen = (date: string, time: string): boolean => date !== istDateString() || slotToMinutes(time) >= istMinutesOfDay() + MIN_LEAD_MINUTES;
