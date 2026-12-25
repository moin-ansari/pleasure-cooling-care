import { VISIT_DAY_ERROR, isSlotOpen, isVisitDay } from "@/lib/visitTime";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { WRONG_REFERENCE, generateBookingRef, normalizeBookingRef } from "@/lib/bookingRef";
import { normalizeIndianMobile } from "@/lib/phone";
import { istDateString, istDateToUtc } from "@/lib/time";
import { BookingBatchInputSchema, BookingInputSchema, CancelInputSchema, RescheduleInputSchema, TrackInputSchema } from "@/schema/booking";
import { isCancellableByCustomer, type BookingStatusValue } from "@/constants/booking";
import type { ApplianceCategoryValue } from "@/constants/appliances";
import { slotLabel } from "@/lib/words";
import { canReviewBooking, type ReviewState } from "./reviews";
import { warrantyStatusOf, type WarrantyStatus } from "./warranty";
import { checkCoverage } from "./serviceAreas";
import { notifyBookingReceived, notifyCancelled, notifyRescheduled } from "./notifications";
import { fail, ok, type Result } from "./result";

type BookingSource = "WEB" | "CHATBOT" | "VOICE" | "ADMIN";

export interface TrackedBooking {
    // Only tells the bookings in the list apart. It opens nothing by itself.
    id: string;
    status: BookingStatusValue;
    applianceCategory: ApplianceCategoryValue;
    applianceSubType: string;
    serviceType: string;
    district: string;
    date: string;
    time: string;
    price: number;
    createdAt: string;
    confirmedArrivalAt: string | null;
    technicianFirstName: string | null;
    canCancel: boolean;
    canReschedule: boolean;
    // What was charged, once the job is done. Null before that.
    bill: { service: number; parts: number; paid: number; declined: boolean } | null;
    isWarrantyRedo: boolean;
    canReview: boolean;
    review: ReviewState | null;
    warranty: WarrantyStatus | null;
}

const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

function withNormalizedMobile(raw: unknown): unknown {
    if (raw && typeof raw === "object" && "mobile" in raw) {
        return { ...raw, mobile: normalizeIndianMobile(String((raw as { mobile: unknown }).mobile ?? "")) };
    }
    return raw;
}

async function getCancelCutoff(): Promise<BookingStatusValue> {
    const settings = await db.settings.findUnique({ where: { id: 1 }, select: { cancelBlockedFrom: true } });
    return settings?.cancelBlockedFrom ?? "ARRIVING";
}

// The visit must be from about an hour from now up to the last day that can be booked.
function checkVisitTime(date: string, time: string): Result<never> | null {
    if (!isVisitDay(date)) return fail("invalid_date", VISIT_DAY_ERROR);
    if (!isSlotOpen(date, time)) return fail("invalid_time", "That time has passed. Choose a later slot or another day.");
    return null;
}

// A visit can move while it could still be cancelled online, and never once the technician has set off.
const canReschedule = (status: BookingStatusValue, cutoff: BookingStatusValue): boolean =>
    (status === "NEW" || status === "CONFIRMED") && isCancellableByCustomer(status, cutoff);

export async function createBooking(
    raw: unknown,
    options: { source?: BookingSource; actor?: { type: "admin"; id: string } } = {},
): Promise<Result<{ bookingRef: string; price: number }>> {
    const parsed = BookingInputSchema.safeParse(withNormalizedMobile(raw));
    if (!parsed.success) return fail("invalid", parsed.error.issues[0].message);
    const input = parsed.data;

    const badTime = checkVisitTime(input.date, input.time);
    if (badTime) return badTime;

    if (await db.blockedPhone.findUnique({ where: { mobile: input.mobile } })) {
        return fail("blocked", "Unable to book with this number. Please contact us.");
    }

    if (input.idempotencyKey) {
        const existing = await db.booking.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
        if (existing && existing.mobile === input.mobile) {
            return ok({ bookingRef: existing.bookingRef, price: existing.price });
        }
    }

    const service = await db.service.findFirst({ where: { id: input.serviceId, isActive: true } });
    if (!service) return fail("service_unavailable", "Selected service is not available");

    const area = await checkCoverage(input.serviceAreaId);
    if (!area) return fail("out_of_area", "Sorry, we don't serve this area yet");

    const data = {
        source: options.source ?? "WEB",
        status: "NEW" as const,
        // The store that serves this city earns from the booking.
        storeId: area.storeId,
        idempotencyKey: input.idempotencyKey,
        customerName: input.customerName,
        mobile: input.mobile,
        streetAddress: input.streetAddress,
        town: input.town,
        pincode: input.pincode,
        serviceAreaId: area.id,
        lat: input.lat,
        lng: input.lng,
        date: istDateToUtc(input.date),
        time: input.time,
        serviceId: service.id,
        applianceCategory: service.applianceCategory,
        applianceSubType: service.applianceSubType,
        serviceType: service.serviceType,
        problem: input.problem || null,
        price: service.price,
        utmSource: input.utmSource,
        utmMedium: input.utmMedium,
        utmCampaign: input.utmCampaign,
        clickId: input.clickId,
        statusHistory: {
            create: {
                toStatus: "NEW" as const,
                changedByType: options.actor?.type ?? "customer",
                changedById: options.actor?.id ?? null,
                note: options.actor ? "Booked by phone" : null,
            },
        },
    };

    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const booking = await db.booking.create({ data: { ...data, bookingRef: generateBookingRef() } });
            await notifyBookingReceived(booking.id);
            return ok({ bookingRef: booking.bookingRef, price: booking.price });
        } catch (error) {
            if (!isUniqueError(error)) throw error;
            // Two copies of the same submit arriving together: the first one won, so answer with its booking.
            const twin = input.idempotencyKey ? await db.booking.findUnique({ where: { idempotencyKey: input.idempotencyKey } }) : null;
            if (twin && twin.mobile === input.mobile) return ok({ bookingRef: twin.bookingRef, price: twin.price });
            if (attempt === 2) throw error;
        }
    }
    return fail("unknown", "Could not create the booking");
}

export interface BatchBookingResult {
    bookings: { bookingRef: string; price: number; serviceType: string }[];
    total: number;
}

// The cart: one visit, several services. Shares one set of customer/address/date/time checks, then creates
// one Booking row per unit (a "qty 2" line becomes 2 independent, separately trackable bookings) atomically
// — either the whole order is created or none of it is, so a bad line never leaves a partial order behind.
export async function createBookingBatch(raw: unknown, options: { source?: BookingSource } = {}): Promise<Result<BatchBookingResult>> {
    const parsed = BookingBatchInputSchema.safeParse(withNormalizedMobile(raw));
    if (!parsed.success) return fail("invalid", parsed.error.issues[0].message);
    const input = parsed.data;

    const badTime = checkVisitTime(input.date, input.time);
    if (badTime) return badTime;

    if (await db.blockedPhone.findUnique({ where: { mobile: input.mobile } })) {
        return fail("blocked", "Unable to book with this number. Please contact us.");
    }

    const area = await checkCoverage(input.serviceAreaId);
    if (!area) return fail("out_of_area", "Sorry, we don't serve this area yet");

    // Idempotent per line: a retried submit (e.g. a flaky connection) reuses the same rows instead of
    // duplicating the order.
    const findExisting = async (): Promise<BatchBookingResult | null> => {
        if (!input.idempotencyKey) return null;
        const keys = input.items.flatMap((item, i) => Array.from({ length: item.qty }, (_, n) => `${input.idempotencyKey}-${i}-${n}`));
        const existing = await db.booking.findMany({
            where: { idempotencyKey: { in: keys } },
            select: { bookingRef: true, price: true, serviceType: true, mobile: true },
        });
        if (existing.length !== keys.length || existing.some((b) => b.mobile !== input.mobile)) return null;
        return {
            bookings: existing.map(({ bookingRef, price, serviceType }) => ({ bookingRef, price, serviceType })),
            total: existing.reduce((n, b) => n + b.price, 0),
        };
    };
    const already = await findExisting();
    if (already) return ok(already);

    const serviceIds = Array.from(new Set(input.items.map((i) => i.serviceId)));
    const services = await db.service.findMany({ where: { id: { in: serviceIds }, isActive: true } });
    const byId = new Map(services.map((s) => [s.id, s]));
    const missing = serviceIds.find((id) => !byId.has(id));
    if (missing) return fail("service_unavailable", "One of the items in your cart is no longer available. Please remove it and try again.");

    const dateUtc = istDateToUtc(input.date);
    const rows = input.items.flatMap((item, i) => {
        const service = byId.get(item.serviceId)!;
        return Array.from({ length: item.qty }, (_, n) => ({
            data: {
                source: options.source ?? "WEB",
                status: "NEW" as const,
                storeId: area.storeId,
                idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}-${i}-${n}` : undefined,
                customerName: input.customerName,
                mobile: input.mobile,
                streetAddress: input.streetAddress,
                town: input.town,
                pincode: input.pincode,
                serviceAreaId: area.id,
                lat: input.lat,
                lng: input.lng,
                date: dateUtc,
                time: input.time,
                serviceId: service.id,
                applianceCategory: service.applianceCategory,
                applianceSubType: service.applianceSubType,
                serviceType: service.serviceType,
                problem: item.problem || null,
                price: service.price,
                utmSource: input.utmSource,
                utmMedium: input.utmMedium,
                utmCampaign: input.utmCampaign,
                clickId: input.clickId,
                statusHistory: { create: { toStatus: "NEW" as const, changedByType: "customer" as const } },
            },
        }));
    });

    // Postgres gives up on the whole transaction after one failed insert, so a clash of references retries the whole order.
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const created = await db.$transaction(
                rows.map((row) =>
                    db.booking.create({
                        data: { ...row.data, bookingRef: generateBookingRef() },
                        select: { id: true, bookingRef: true, price: true, serviceType: true },
                    }),
                ),
            );
            for (const b of created) await notifyBookingReceived(b.id);
            return ok({
                bookings: created.map(({ bookingRef, price, serviceType }) => ({ bookingRef, price, serviceType })),
                total: created.reduce((n, b) => n + b.price, 0),
            });
        } catch (error) {
            if (!isUniqueError(error)) throw error;
            // Two copies of the same order arriving together: the first one won, so answer with its bookings.
            const twin = await findExisting();
            if (twin) return ok(twin);
        }
    }
    return fail("unknown", "Could not create the order. Please try again.");
}

// Anyone who knows the phone number can ask for this, so it returns no address, no phone number and no booking reference.
// The reference is what proves a person made the booking when they cancel, review or claim.
export async function trackBookingsByPhone(raw: unknown): Promise<Result<TrackedBooking[]>> {
    const parsed = TrackInputSchema.safeParse(withNormalizedMobile(raw));
    if (!parsed.success) return fail("invalid", parsed.error.issues[0].message);

    const [bookings, cutoff] = await Promise.all([
        db.booking.findMany({
            where: { mobile: parsed.data.mobile },
            orderBy: { createdAt: "desc" },
            take: 20,
            include: {
                serviceArea: { select: { district: true } },
                technician: { select: { name: true } },
                claimsAgainst: { orderBy: { createdAt: "desc" }, select: { status: true, rejectReason: true, createdAt: true } },
                review: { select: { rating: true, comment: true } },
            },
        }),
        getCancelCutoff(),
    ]);

    return ok(
        bookings.map((b) => ({
            id: b.id,
            status: b.status,
            applianceCategory: b.applianceCategory,
            applianceSubType: b.applianceSubType,
            serviceType: b.serviceType,
            district: b.serviceArea.district,
            date: istDateString(b.date),
            time: b.time,
            price: b.price,
            createdAt: b.createdAt.toISOString(),
            confirmedArrivalAt: b.confirmedArrivalAt ? b.confirmedArrivalAt.toISOString() : null,
            technicianFirstName: b.technician ? b.technician.name.trim().split(/\s+/)[0] : null,
            canCancel: isCancellableByCustomer(b.status, cutoff),
            canReschedule: canReschedule(b.status, cutoff),
            bill:
                b.status === "COMPLETED"
                    ? { service: b.laborAmount, parts: b.partsAmount, paid: b.amountCollected ?? b.laborAmount + b.partsAmount, declined: b.repairDeclined }
                    : null,
            isWarrantyRedo: !!b.warrantyClaimOfId,
            canReview: canReviewBooking(b),
            review: b.review,
            warranty: warrantyStatusOf(b),
        })),
    );
}

export async function cancelBooking(raw: unknown): Promise<Result<{ bookingRef: string }>> {
    const parsed = CancelInputSchema.safeParse(withNormalizedMobile(raw));
    if (!parsed.success) return fail("invalid", parsed.error.issues[0].message);
    const { bookingRef, bookingId, mobile, reason } = parsed.data;

    const booking = await db.booking.findFirst({ where: { bookingRef: normalizeBookingRef(bookingRef), mobile, ...(bookingId ? { id: bookingId } : {}) } });
    // Same answer for "no such booking" and "not your booking" so references cannot be probed.
    if (!booking) return fail("not_found", WRONG_REFERENCE);

    if (!isCancellableByCustomer(booking.status, await getCancelCutoff())) {
        return fail("not_cancellable", "This booking can no longer be cancelled online. Please call us.");
    }

    const changed = await db.$transaction(async (tx) => {
        // The status is part of the filter, so a job that just moved on or finished is never overwritten.
        const result = await tx.booking.updateMany({
            where: { id: booking.id, status: booking.status },
            data: { status: "CANCELLED", cancelReason: reason || null },
        });
        if (result.count === 0) return false;
        await tx.bookingStatusHistory.create({
            data: { bookingId: booking.id, fromStatus: booking.status, toStatus: "CANCELLED", changedByType: "customer", note: reason || null },
        });
        return true;
    });
    if (!changed) return fail("conflict", "This booking was just updated. Please check it again.");

    await notifyCancelled(booking.id);
    return ok({ bookingRef: booking.bookingRef });
}

// The customer moves the visit. A confirmed booking goes back to New, because the technician may not be free at the new time.
export async function rescheduleBooking(raw: unknown): Promise<Result<{ bookingRef: string }>> {
    const parsed = RescheduleInputSchema.safeParse(withNormalizedMobile(raw));
    if (!parsed.success) return fail("invalid", parsed.error.issues[0].message);
    const { bookingRef, bookingId, mobile, date, time } = parsed.data;

    const booking = await db.booking.findFirst({ where: { bookingRef: normalizeBookingRef(bookingRef), mobile, ...(bookingId ? { id: bookingId } : {}) } });
    // Same answer for "no such booking" and "not your booking" so references cannot be probed.
    if (!booking) return fail("not_found", WRONG_REFERENCE);
    if (!canReschedule(booking.status, await getCancelCutoff())) {
        return fail("not_reschedulable", "This visit can no longer be changed online. Please call us.");
    }
    const badTime = checkVisitTime(date, time);
    if (badTime) return badTime;
    const oldDate = istDateString(booking.date);
    if (oldDate === date && booking.time === time) return fail("same_time", "Your visit is already at this time. Choose another.");

    const changed = await db.$transaction(async (tx) => {
        // The status is part of the filter, so a technician who just set off is never pulled back.
        const result = await tx.booking.updateMany({
            where: { id: booking.id, status: booking.status },
            data: {
                date: istDateToUtc(date),
                time,
                status: "NEW",
                technicianId: null,
                confirmedArrivalAt: null,
                etaAt: null,
                reassignRequestedAt: null,
                reassignReason: null,
            },
        });
        if (result.count === 0) return false;
        await tx.bookingStatusHistory.create({
            data: {
                bookingId: booking.id,
                fromStatus: booking.status,
                toStatus: "NEW",
                changedByType: "customer",
                note: `Customer moved the visit from ${oldDate}, ${slotLabel(booking.time)} to ${date}, ${slotLabel(time)}`,
            },
        });
        return true;
    });
    if (!changed) return fail("conflict", "This booking was just updated. Please check it again.");

    await notifyRescheduled(booking.id, booking.technicianId);
    return ok({ bookingRef: booking.bookingRef });
}
