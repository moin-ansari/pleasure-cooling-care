import { PrismaClient } from "@prisma/client";
import appliancesdata from "../src/db/appliancesdata.json";
import servicesdata from "../src/db/servicesdata.json";

const db = new PrismaClient();

// Guarantee windows agreed with the owner; every other service starts at 0 (none) and is set in admin.
const WARRANTY_DAYS: Record<string, number> = {
    "AC Repair": 30,
    "AC Install": 30,
    "Anti-rust deep clean AC service": 30,
    "Gas leak fix & refill": 30,
};

async function main() {
    // The owner's own store. Technicians pay it 20% of the service charge, all of which goes to the owner.
    const main = await db.store.findFirst({ where: { isMain: true } });
    const mainStore =
        main ?? (await db.store.create({ data: { name: "Main store", isMain: true, technicianRatePercent: "20", ownerRatePercent: "20", flatAmount: "0" } }));

    for (const district of ["Bareilly", "Pilibhit"]) {
        await db.serviceArea.upsert({
            where: { state_district: { state: "Uttar Pradesh", district } },
            update: {},
            create: { state: "Uttar Pradesh", district, isActive: true, storeId: mainStore.id },
        });
    }

    await db.settings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
    });

    // "Split / Window" and blank types become one row per AC type.
    for (const item of servicesdata) {
        const listed = item.acType
            .split("/")
            .map((t) => t.trim())
            .filter(Boolean);
        const subTypes = listed.length ? listed : ["Split", "Window"];

        for (const applianceSubType of subTypes) {
            await db.service.upsert({
                where: {
                    applianceCategory_applianceSubType_serviceType: {
                        applianceCategory: "AC",
                        applianceSubType,
                        serviceType: item.serviceType,
                    },
                },
                update: {},
                create: {
                    applianceCategory: "AC",
                    applianceSubType,
                    serviceType: item.serviceType,
                    price: Number(item.price),
                    image: item.image,
                    desc: item.desc,
                    warrantyDurationDays: WARRANTY_DAYS[item.serviceType] ?? 0,
                    durationMinutes: item.minutes,
                },
            });
        }
    }

    // Fridge, washing machine and geyser services start hidden: the owner checks each price, then shows it.
    for (const s of appliancesdata) {
        const applianceCategory = s.category as "REFRIGERATOR" | "WASHING_MACHINE" | "GEYSER";
        const key = { applianceCategory, applianceSubType: s.subType, serviceType: s.serviceType };
        await db.service.upsert({
            where: { applianceCategory_applianceSubType_serviceType: key },
            update: {},
            create: { ...key, price: s.price, image: s.image, desc: s.desc, warrantyDurationDays: s.warrantyDays, durationMinutes: s.minutes, isActive: false },
        });
    }

    console.log("Seeded service areas, settings and services");
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => db.$disconnect());
