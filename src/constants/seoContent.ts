import type { ApplianceCategoryValue } from "@/constants/appliances";
import type { ServiceItem } from "@/types/service";
import { knowledgeFor } from "@/content/applianceKnowledge";

export interface CategoryContent {
    // Used in headings: "{heading} repair in Bareilly"
    heading: string;
    // Lower-case name used inside sentences.
    noun: string;
    // `installs` is true when an installation service is on sale for this appliance.
    intro: (district: string, installs: boolean) => string;
    problemsTitle: string;
    problems: string[];
    specificFaq: { question: (district: string) => string; answer: string };
}

// Owner to review: wording here is general guidance, not a promise about specific brands or timings.
export const CATEGORY_CONTENT: Record<ApplianceCategoryValue, CategoryContent> = {
    AC: {
        heading: "AC",
        noun: "air conditioner",
        intro: (d, installs) =>
            `Book an AC technician at your home in ${d}. We repair split and window air conditioners, fix gas leaks and refill gas, and do deep cleaning.${installs ? " We also install and uninstall." : ""}`,
        problemsTitle: "AC problems we fix",
        problems: [
            "AC running but not cooling",
            "Water leaking from the indoor unit",
            "Strange noise or vibration",
            "Gas leakage and low gas",
            "AC not turning on, or tripping the power",
            "Foul smell or weak airflow",
        ],
        specificFaq: {
            question: (d) => `My AC in ${d} is running but not cooling. What could be wrong?`,
            answer: "Common causes are dirty filters or coils, low refrigerant from a leak, or a weak capacitor or compressor. A technician checks the unit and tells you what is wrong before any major work starts.",
        },
    },
    REFRIGERATOR: {
        heading: "Refrigerator",
        noun: "refrigerator",
        intro: (d) =>
            `Get your refrigerator or fridge-freezer checked at home in ${d}. Our technicians handle cooling problems, compressor and thermostat faults, water leakage and door seal issues.`,
        problemsTitle: "Refrigerator problems we fix",
        problems: [
            "Fridge or freezer not cooling",
            "Ice build-up in the freezer",
            "Water leaking inside or under the fridge",
            "Loud compressor noise or frequent on-off",
            "Door not sealing properly",
            "Refrigerator not switching on",
            "Food freezing in the fridge part",
            "Freezer cold but fridge part warm",
        ],
        specificFaq: {
            question: (d) => `Why is my refrigerator in ${d} not cooling properly?`,
            answer: "It can be a faulty thermostat, a blocked or iced-up evaporator, a weak compressor or a gas leak. A technician tests these on site and explains the fix before starting.",
        },
    },
    WASHING_MACHINE: {
        heading: "Washing Machine",
        noun: "washing machine",
        intro: (d, installs) =>
            `Book a washing machine technician in ${d}. We fix common faults at your home, such as water not draining, a drum that does not spin, and leaks.${installs ? " We also install machines." : ""}`,
        problemsTitle: "Washing machine problems we fix",
        problems: [
            "Not draining water",
            "Drum not spinning",
            "Water leaking from the machine",
            "Loud noise or heavy vibration",
            "Not filling with water",
            "Machine not starting or showing error codes",
            "Door stuck after the wash",
            "Bad smell or marks on clothes",
        ],
        specificFaq: {
            question: (d) => `Why is my washing machine in ${d} not draining?`,
            answer: "A blocked drain hose or filter, or a faulty drain pump, is the usual cause. A technician can clear or replace the part on the same visit if it is available.",
        },
    },
    GEYSER: {
        heading: "Geyser",
        noun: "geyser",
        intro: (d, installs) =>
            `Book a geyser technician in ${d}. We fix heating, leaking and tripping problems at your home.${installs ? " We also install geysers." : ""}`,
        problemsTitle: "Geyser problems we fix",
        problems: [
            "Water not heating",
            "Water leaking from the tank or pipes",
            "Geyser tripping the power",
            "Low hot water flow",
            "Thermostat or heating element failure",
            "Scale build-up inside the tank",
            "Shock from the tap or geyser",
            "Noise while heating",
            "Rusty or smelly hot water",
        ],
        specificFaq: {
            question: (d) => `Why is my geyser in ${d} not heating the water?`,
            answer: "Often the heating element or thermostat has failed. If you see water leaking near the electrical connection, switch the geyser off at the mains and stop using it until a technician has checked it.",
        },
    },
};

// An installation service must be on sale before a page says "installation".
export const installsFor = (category: ApplianceCategoryValue, services: ServiceItem[]): boolean =>
    services.some((s) => s.applianceCategory === category && /\binstall/i.test(s.serviceType));
export const workFor = (category: ApplianceCategoryValue, services: ServiceItem[]): string =>
    installsFor(category, services) ? "repair & installation" : "repair";

export interface Faq {
    question: string;
    answer: string;
}

// With no category the FAQs are general (used on district pages).
export function buildFaqs(district: string, servedDistricts: string[], category?: ApplianceCategoryValue): Faq[] {
    const content = category ? CATEGORY_CONTENT[category] : null;
    const noun = content ? content.noun : "appliance";
    const served = servedDistricts.length ? servedDistricts.join(" and ") : district;
    const faqs: Faq[] = [
        {
            question: `How do I book ${noun} service in ${district}?`,
            answer: "Fill in the booking form on this page with your service, address, date and time. We will confirm your booking, and you can check its status any time on the Track & claim page using your mobile number.",
        },
    ];
    if (content) {
        faqs.push({ question: content.specificFaq.question(district), answer: content.specificFaq.answer }, ...(knowledgeFor(category!)?.faqs ?? []));
    }
    faqs.push(
        {
            question: "Which areas do you cover?",
            answer: `We serve towns and villages across ${served}. If your district is not listed yet, the booking form will tell you.`,
        },
        {
            question: "How much does the service cost?",
            answer: "The price of each service is shown on this page. For a repair, that price is the visit fee. The technician tells you the full cost, including parts, before starting. The visit fee is taken off the final bill.",
        },
        {
            question: "Can I cancel or check my booking?",
            answer: "Yes. Open the Track & claim page and enter your mobile number to see its status. With your booking reference you can also change the date or time, or cancel, until the technician is on the way.",
        },
    );
    return faqs;
}
