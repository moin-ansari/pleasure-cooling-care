// Sample ratings for every service, so each card and page can be seen as it will look with reviews.
// Only for a database on this computer: called by demo.ts, never by the normal seed. It only adds, and running it twice adds nothing new.
import type { PrismaClient } from "@prisma/client";
import { generateBookingRef } from "../src/lib/bookingRef";
import { splitCommission } from "../src/lib/money";
import { istDateString, istDateToUtc } from "../src/lib/time";

const DAY = 86400000;
const PER_SERVICE = 3;
const WORKERS: Record<string, string[]> = {
    AC: ["ravi@example.com", "amit@example.com"],
    REFRIGERATOR: ["ravi@example.com", "sanjay@example.com"],
    WASHING_MACHINE: ["sanjay@example.com"],
    GEYSER: ["amit@example.com"],
};
const CUSTOMERS = ["Neha Mishra", "Arjun Rawat", "Shabana Khan", "Vikas Yadav", "Pooja Rastogi", "Harpreet Singh", "Kavita Joshi", "Imtiaz Ali"];
const REVIEWS: [number, string][] = [
    [5, "Came on time and explained the work clearly."],
    [5, "Told me the cost first, then started. Neat work."],
    [4, "Good work. Came a little late but called before."],
    [5, "Polite, and cleaned the area after the work."],
    [4, "Working fine since the visit."],
];

export async function addSampleReviews(db: PrismaClient): Promise<number> {
    if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Sample reviews are only for a local database.");

    const area = await db.serviceArea.findFirstOrThrow({ where: { district: "Bareilly" } });
    const technicians = new Map((await db.technician.findMany()).map((t) => [t.workEmail, t]));
    const services = await db.service.findMany({ orderBy: [{ isActive: "desc" }, { price: "asc" }], distinct: ["applianceCategory", "serviceType"] });
    const earned = new Map<string, number>();
    let added = 0;

    for (let round = 0; round < PER_SERVICE; round++) {
        for (const [i, s] of services.entries()) {
            const idempotencyKey = `sample-review-${s.applianceCategory}-${s.serviceType}-${round}`;
            if (await db.booking.findUnique({ where: { idempotencyKey }, select: { id: true } })) continue;
            const emails = WORKERS[s.applianceCategory];
            const technician = technicians.get(emails[(i + round) % emails.length]);
            if (!technician) continue;

            const n = round * services.length + i;
            const completedAt = new Date(Date.now() - (32 + n) * DAY);
            const customerName = CUSTOMERS[n % CUSTOMERS.length];
            const [rating, comment] = REVIEWS[n % REVIEWS.length];
            const commission = splitCommission(s.price, { ratePercent: 20, ownerRatePercent: 20, flatAmount: 0 }).technicianOwes;
            await db.booking.create({
                data: {
                    bookingRef: generateBookingRef(),
                    idempotencyKey,
                    source: "WEB",
                    status: "COMPLETED",
                    storeId: technician.storeId,
                    customerName,
                    mobile: `92222222${String(n % CUSTOMERS.length).padStart(2, "0")}`,
                    streetAddress: "Sample address",
                    town: "Bareilly",
                    pincode: "243001",
                    serviceAreaId: area.id,
                    date: istDateToUtc(istDateString(completedAt)),
                    time: "10:00 AM",
                    serviceId: s.id,
                    applianceCategory: s.applianceCategory,
                    applianceSubType: s.applianceSubType,
                    serviceType: s.serviceType,
                    price: s.price,
                    laborAmount: s.price,
                    amountCollected: s.price,
                    commissionRateApplied: "20.00",
                    commissionFlatApplied: "0.00",
                    ownerRateApplied: "20.00",
                    technicianId: technician.id,
                    completedAt,
                    createdAt: new Date(completedAt.getTime() - DAY),
                    warrantyExpiresAt: s.warrantyDurationDays > 0 ? new Date(completedAt.getTime() + s.warrantyDurationDays * DAY) : null,
                    statusHistory: { create: { toStatus: "COMPLETED", changedByType: "technician", changedById: technician.id, createdAt: completedAt } },
                    ledgerEntries: {
                        create: {
                            technicianId: technician.id,
                            storeId: technician.storeId,
                            type: "COMMISSION_OWED",
                            amount: commission.toFixed(2),
                            note: `20% of ₹${s.price}`,
                            createdAt: completedAt,
                        },
                    },
                    review: { create: { technicianId: technician.id, customerName, rating, comment, createdAt: new Date(completedAt.getTime() + DAY) } },
                },
            });
            earned.set(technician.id, (earned.get(technician.id) ?? 0) + commission);
            added++;
        }
    }

    // These old jobs are already settled, so what each technician owes today does not change.
    for (const t of technicians.values()) {
        const amount = earned.get(t.id);
        if (amount)
            await db.ledgerEntry.create({
                data: {
                    technicianId: t.id,
                    storeId: t.storeId,
                    type: "OFFICE_PAYMENT",
                    amount: (-amount).toFixed(2),
                    note: "Older jobs settled",
                    createdAt: new Date(Date.now() - 31 * DAY),
                },
            });
    }

    // A technician still without a review gets one on a finished job.
    for (const t of technicians.values()) {
        if (await db.review.findFirst({ where: { technicianId: t.id }, select: { id: true } })) continue;
        const job = await db.booking.findFirst({ where: { technicianId: t.id, status: "COMPLETED", review: null }, orderBy: { completedAt: "desc" } });
        if (!job) continue;
        await db.review.create({ data: { bookingId: job.id, technicianId: t.id, customerName: job.customerName, rating: 5, comment: REVIEWS[1][1] } });
        added++;
    }
    return added;
}
