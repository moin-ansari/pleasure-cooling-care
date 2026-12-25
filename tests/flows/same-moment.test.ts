// Two people, or one impatient finger, acting at the same moment. Each case is repeated because the timing varies.
import { afterAll, beforeAll, expect, test } from "vitest";
import { arrivalAt, book, call, db, order, OWNER, PIN, signIn, technicianSignIn } from "./client";

type Caller = Awaited<ReturnType<typeof signIn>>;
const ROUNDS = 12;
let owner: Caller;
let tech: Caller;
let technicianId = "";
beforeAll(async () => {
    owner = await signIn(OWNER);
    // Their own technician, so the money checks in the other files are not disturbed.
    const area = await db.serviceArea.findFirstOrThrow({ where: { district: "Bareilly" } });
    const workEmail = `fast${Date.now()}@example.com`;
    technicianId = (
        await owner("POST", "/api/admin/technicians", {
            name: "Fast Fingers",
            phone: "9800000002",
            workEmail,
            pin: PIN,
            specializations: ["AC"],
            serviceAreaIds: [area.id],
            isActive: true,
        })
    ).json.data.id;
    tech = await technicianSignIn(workEmail);
});
afterAll(() => db.$disconnect());

const rounds = Array.from({ length: ROUNDS }, (_, i) => i);
const assigned = async () => {
    const booking = await book();
    await owner("POST", `/api/admin/bookings/${booking.id}/assign`, { technicianId, arrivalAt: arrivalAt(2) });
    return booking;
};
const step = (id: string, body: unknown) => tech("PUT", `/api/technician/jobs/${id}/status`, body);
const DONE = { status: "COMPLETED", laborAmount: 500, partsAmount: 0, amountCollected: 500 };
const completed = async () => {
    const booking = await assigned();
    await step(booking.id, { status: "ARRIVING", etaMinutes: 10 });
    await step(booking.id, { status: "WORKING" });
    await step(booking.id, DONE);
    return booking;
};

test("the same order sent five times at once is saved once", async () => {
    for (let i = 0; i < 4; i++) {
        const base = await order();
        const body = { ...base, items: [{ ...base.items[0], qty: 2 }] };
        // Three is the limit of orders per number per hour, so three copies.
        const replies = await Promise.all([1, 2, 3].map(() => call("POST", "/api/bookings/batch", body)));
        expect(
            replies.map((r) => r.code),
            JSON.stringify(replies.map((r) => r.json)),
        ).toEqual([200, 200, 200]);
        expect(await db.booking.count({ where: { mobile: body.mobile } })).toBe(2);
        expect(
            new Set(
                replies.map((r) =>
                    r.json.data.bookings
                        .map((b: { bookingRef: string }) => b.bookingRef)
                        .sort()
                        .join(),
                ),
            ).size,
        ).toBe(1);
    }
});

test("the same single booking sent three times at once is saved once", async () => {
    for (let i = 0; i < 4; i++) {
        const { items, ...rest } = await order();
        const body = { ...rest, serviceId: items[0].serviceId };
        const replies = await Promise.all([1, 2, 3].map(() => call("POST", "/api/bookings", body)));
        expect(
            replies.map((r) => r.json.status),
            JSON.stringify(replies.map((r) => r.json)),
        ).toEqual(["success", "success", "success"]);
        expect(await db.booking.count({ where: { mobile: body.mobile } })).toBe(1);
    }
});

test("customer cancels while the technician sets off: exactly one of them wins", async () => {
    for (const _ of rounds) {
        const booking = await assigned();
        const [cancel, arriving] = await Promise.all([
            call("POST", "/api/bookings/cancel", { bookingRef: booking.bookingRef, mobile: booking.mobile }),
            step(booking.id, { status: "ARRIVING", etaMinutes: 10 }),
        ]);
        const { status } = await db.booking.findUniqueOrThrow({ where: { id: booking.id } });
        const wins = [cancel.json.status === "success", arriving.json.status === "success"];
        expect(wins.filter(Boolean), `both said yes, saved as ${status}`).toHaveLength(1);
        expect(status).toBe(wins[0] ? "CANCELLED" : "ARRIVING");
    }
});

test("tapping Complete three times posts the commission once", async () => {
    for (const _ of rounds.slice(0, 6)) {
        const booking = await assigned();
        await step(booking.id, { status: "ARRIVING", etaMinutes: 10 });
        await step(booking.id, { status: "WORKING" });
        await Promise.all([1, 2, 3].map(() => step(booking.id, DONE)));
        expect(await db.ledgerEntry.count({ where: { bookingId: booking.id } })).toBe(1);
    }
});

test("claims, approvals, reviews and corrections sent twice at once count once", async () => {
    for (const _ of rounds.slice(0, 6)) {
        const booking = await completed();
        const key = { bookingRef: booking.bookingRef, mobile: booking.mobile };
        await Promise.all([1, 2, 3].map(() => call("POST", "/api/bookings/warranty-claim", { ...key, issue: "It is making a loud noise" })));
        const claims = await db.warrantyClaim.findMany({ where: { originalBookingId: booking.id } });
        expect(claims).toHaveLength(1);

        await Promise.all([1, 2].map(() => owner("POST", `/api/admin/warranty-claims/${claims[0].id}/approve`, { arrivalAt: arrivalAt(3) })));
        expect(await db.booking.count({ where: { warrantyClaimOfId: booking.id } })).toBe(1);

        await Promise.all([1, 2].map(() => call("POST", "/api/bookings/review", { ...key, rating: 4 })));
        expect(await db.review.count({ where: { bookingId: booking.id } })).toBe(1);

        await Promise.all(
            [1, 2, 3].map(() =>
                owner("PUT", `/api/admin/bookings/${booking.id}/amounts`, { laborAmount: 300, partsAmount: 0, amountCollected: 300, note: "Discount given" }),
            ),
        );
        const total = await db.ledgerEntry.aggregate({ _sum: { amount: true }, where: { bookingId: booking.id } });
        expect(Number(total._sum.amount)).toBe(60);
    }
});
