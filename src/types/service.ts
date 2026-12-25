import type { ApplianceCategoryValue } from "@/constants/appliances";

export interface ServiceItem {
    id: string;
    applianceCategory: ApplianceCategoryValue;
    applianceSubType: string;
    serviceType: string;
    price: number;
    image: string | null;
    desc: string[];
    warrantyDurationDays: number;
    // About how long the visit takes. 0 means not shown.
    durationMinutes: number;
    isActive: boolean;
}
