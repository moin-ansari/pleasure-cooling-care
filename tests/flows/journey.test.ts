// The main promises of the app, step by step: book, assign, do the work, pay, review, claim the guarantee.
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { arrivalAt, book, call, db, day, MANAGER, newMobile, order, OWNER, owes, signIn, storeOwes, technicianByEmail, technicianSignIn } from "./client";

type Caller = Awaited<ReturnType<typeof signIn>>;
let owner: Caller;
let manager: Caller;
beforeAll(async () => {
    [owner, manager] = await Promise.all([signIn(OWNER), signIn(MANAGER)]);
});
afterAll(() => db.$disconnect());

async function finish(tech: Caller, id: string, labor = 1000, parts = 250) {
    for (const step of [
        { status: "ARRIVING", etaMinutes: 30 },
        { status: "WORKING" },
        { status: "COMPLETED", laborAmount: labor, partsAmount: parts, amountCollected: labor + parts },
    ]) {
        const r = await tech("PUT", `/api/technician/jobs/${id}/status`, step);
        expect(r.code, JSON.stringify(r.json)).toBe(200);
    }
}

describe("a booking from start to finish", () => {
    test("customer orders two services, quantity counted, price taken from the server", async () => {
        const services = await db.service.findMany({ where: { isActive: true }, take: 2, orderBy: { price: "asc" } });
        const body = await order({
            items: [
                { serviceId: services[0].id, qty: 2, price: 1, problem: "  Noise: only at night  " },
                { serviceId: services[1].id, qty: 1 },
            ],
            price: 1,
        });
        const r = await call("POST", "/api/bookings/batch", body);
        expect(r.code).toBe(200);
        expect(r.json.data.bookings).toHaveLength(3);
        expect(r.json.data.total).toBe(services[0].price * 2 + services[1].price);

        const track = await call("POST", "/api/bookings/track", { mobile: `+91 ${body.mobile}` });
        expect(track.json.data).toHaveLength(3);
        // The phone number alone must never reveal where the customer lives.
        expect(JSON.stringify(track.json)).not.toContain(body.streetAddress);
        expect(JSON.stringify(track.json)).not.toContain(body.mobile);
        expect(JSON.stringify(track.json)).not.toContain("only at night");
        const saved = await db.booking.findMany({ where: { mobile: body.mobile }, select: { serviceId: true, problem: true } });
        expect(saved.filter((b) => b.serviceId === services[0].id).map((b) => b.problem)).toEqual(["Noise: only at night", "Noise: only at night"]);
        expect(saved.find((b) => b.serviceId === services[1].id)?.problem).toBeNull();
        const long = await call("POST", "/api/bookings/batch", await order({ items: [{ serviceId: services[0].id, qty: 1, problem: "x".repeat(201) }] }));
        expect(long.code).toBe(400);
        for (const b of r.json.data.bookings) expect(JSON.stringify(track.json)).not.toContain(b.bookingRef);
    });

    test("office assigns, technician works, commission, review, guarantee and free re-service", async () => {
        const booking = await book();
        const ravi = await technicianByEmail("ravi@example.com");
        const [asRavi, asSanjay] = await Promise.all([technicianSignIn("ravi@example.com"), technicianSignIn("sanjay@example.com")]);
        const before = await owes(ravi.id);

        const list = await owner("GET", `/api/admin/bookings?group=new&q=${booking.bookingRef}`);
        expect(list.json.data.items.map((b: { id: string }) => b.id)).toEqual([booking.id]);

        const assigned = await owner("POST", `/api/admin/bookings/${booking.id}/assign`, { technicianId: ravi.id, arrivalAt: arrivalAt() });
        expect(assigned.json.data.status).toBe("CONFIRMED");

        const job = await asRavi("GET", `/api/technician/jobs/${booking.id}`);
        expect(job.json.data.mobile).toBe(booking.mobile);
        expect((await asSanjay("GET", `/api/technician/jobs/${booking.id}`)).code).toBe(404);
        expect((await asSanjay("PUT", `/api/technician/jobs/${booking.id}/status`, { status: "ARRIVING", etaMinutes: 20 })).code).toBe(404);

        // Steps cannot be skipped, and a technician cannot cancel.
        expect(
            (await asRavi("PUT", `/api/technician/jobs/${booking.id}/status`, { status: "COMPLETED", laborAmount: 1, partsAmount: 0, amountCollected: 1 }))
                .code,
        ).toBe(400);
        expect((await asRavi("PUT", `/api/technician/jobs/${booking.id}/status`, { status: "CANCELLED" })).code).toBe(400);

        await finish(asRavi, booking.id);
        expect(await owes(ravi.id)).toBeCloseTo(before + 200, 2); // 20% of the Rs 1000 service charge, nothing on parts

        // Once finished, the technician no longer sees how to reach the customer.
        const closed = await asRavi("GET", `/api/technician/jobs/${booking.id}`);
        expect(closed.json.data.mobile).toBeNull();
        expect(closed.json.data.streetAddress).toBeNull();

        const key = { bookingRef: booking.bookingRef, mobile: booking.mobile };
        expect((await call("POST", "/api/bookings/cancel", key)).json.code).toBe("not_cancellable");
        expect((await call("POST", "/api/bookings/review", { ...key, mobile: newMobile(), rating: 1 })).json.code).toBe("not_found");
        expect((await call("POST", "/api/bookings/review", { ...key, rating: 5, comment: "Quick and tidy" })).json.status).toBe("success");
        expect((await call("POST", "/api/bookings/review", { ...key, rating: 1 })).json.code).toBe("already_reviewed");

        const done = await db.booking.findUniqueOrThrow({ where: { id: booking.id } });
        expect(done.warrantyExpiresAt).not.toBeNull();
        expect((await call("POST", "/api/bookings/warranty-claim", { ...key, issue: "It stopped cooling again today" })).json.status).toBe("success");
        const claim = await db.warrantyClaim.findFirstOrThrow({ where: { originalBookingId: booking.id } });
        const approved = await owner("POST", `/api/admin/warranty-claims/${claim.id}/approve`, { arrivalAt: arrivalAt(2) });
        expect(approved.code).toBe(200);

        const redo = await db.booking.findUniqueOrThrow({ where: { bookingRef: approved.json.data.bookingRef } });
        expect([redo.price, redo.status, redo.technicianId]).toEqual([0, "CONFIRMED", ravi.id]);
        const beforeRedo = await owes(ravi.id);
        await finish(asRavi, redo.id, 500, 0);
        expect(await owes(ravi.id)).toBe(beforeRedo); // a free re-service earns no commission
        expect((await db.booking.findUniqueOrThrow({ where: { id: redo.id } })).warrantyExpiresAt).toBeNull();
    });

    test("a customer who says no to the repair pays the visit fee only and gets no guarantee", async () => {
        const service = await db.service.findFirstOrThrow({ where: { isActive: true, serviceType: "Refrigerator Repair", warrantyDurationDays: { gt: 0 } } });
        const install = await db.service.findFirstOrThrow({ where: { isActive: true, serviceType: "AC Install" } });
        const body = await order({ items: [service, install].map((s) => ({ serviceId: s.id, qty: 1 })) });
        expect((await call("POST", "/api/bookings/batch", body)).code).toBe(200);
        const [repair, other] = await Promise.all(
            [service, install].map((s) => db.booking.findFirstOrThrow({ where: { mobile: body.mobile, serviceId: s.id } })),
        );
        const ravi = await technicianByEmail("ravi@example.com");
        const asRavi = await technicianSignIn("ravi@example.com");
        const before = await owes(ravi.id);
        const no = { status: "COMPLETED", laborAmount: 5000, partsAmount: 900, amountCollected: service.price, declined: true };
        for (const b of [repair, other]) {
            expect((await owner("POST", `/api/admin/bookings/${b.id}/assign`, { technicianId: ravi.id, arrivalAt: arrivalAt() })).code).toBe(200);
            await asRavi("PUT", `/api/technician/jobs/${b.id}/status`, { status: "ARRIVING", etaMinutes: 20 });
            await asRavi("PUT", `/api/technician/jobs/${b.id}/status`, { status: "WORKING" });
        }
        // An installation has a fixed price, so there is no visit fee to fall back to.
        expect((await asRavi("PUT", `/api/technician/jobs/${other.id}/status`, no)).code).toBe(400);
        expect((await asRavi("PUT", `/api/technician/jobs/${repair.id}/status`, no)).code).toBe(200);

        const done = await db.booking.findUniqueOrThrow({ where: { id: repair.id } });
        expect(done).toMatchObject({ repairDeclined: true, laborAmount: service.price, partsAmount: 0, warrantyExpiresAt: null });
        expect(await owes(ravi.id)).toBeCloseTo(before + service.price * 0.2, 2);
        const track = await call("POST", "/api/bookings/track", { mobile: body.mobile });
        const seen = track.json.data.find((b: { id: string }) => b.id === repair.id);
        expect(seen.bill).toEqual({ service: service.price, parts: 0, paid: service.price, declined: true });
        expect(seen.warranty).toBeNull();
        expect(track.json.data.find((b: { id: string }) => b.id === other.id).bill).toBeNull();
    });

    test("a customer moves the visit, and the office assigns again", async () => {
        const booking = await book();
        const ravi = await technicianByEmail("ravi@example.com");
        const asRavi = await technicianSignIn("ravi@example.com");
        await owner("POST", `/api/admin/bookings/${booking.id}/assign`, { technicianId: ravi.id, arrivalAt: arrivalAt() });
        const move = (body: object) => call("POST", "/api/bookings/reschedule", { bookingRef: booking.bookingRef, mobile: booking.mobile, ...body });

        expect((await move({ mobile: newMobile(), date: day(4), time: "04:00 PM" })).json.code).toBe("not_found");
        expect((await move({ date: day(-1), time: "04:00 PM" })).json.code).toBe("invalid_date");
        expect((await move({ date: day(90), time: "04:00 PM" })).json.code).toBe("invalid_date");
        expect((await move({ date: day(4), time: "03:33 PM" })).json.status).toBe("error");
        expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).technicianId).toBe(ravi.id);

        expect((await move({ date: day(4), time: "04:00 PM" })).json.status).toBe("success");
        expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({
            status: "NEW",
            time: "04:00 PM",
            technicianId: null,
            confirmedArrivalAt: null,
        });
        expect((await asRavi("GET", `/api/technician/jobs/${booking.id}`)).code).toBe(404);
        expect((await move({ date: day(4), time: "04:00 PM" })).json.code).toBe("same_time");

        // Once the technician has set off, it is too late.
        await owner("POST", `/api/admin/bookings/${booking.id}/assign`, { technicianId: ravi.id, arrivalAt: arrivalAt(4) });
        await asRavi("PUT", `/api/technician/jobs/${booking.id}/status`, { status: "ARRIVING", etaMinutes: 20 });
        expect((await move({ date: day(5), time: "04:00 PM" })).json.code).toBe("not_reschedulable");
    });

    test("office edits, notes, changes the price, moves the job and corrects the money", async () => {
        const booking = await book();
        const url = `/api/admin/bookings/${booking.id}`;
        expect((await owner("PUT", `${url}/edit`, { town: "Izatnagar", date: day(3), time: "04:00 PM" })).code).toBe(200);
        expect((await owner("POST", `${url}/note`, { note: "Call before coming" })).code).toBe(200);
        expect((await owner("PUT", `${url}/price`, { price: 777 })).json.data.price).toBe(777);

        const [amit, ravi] = await Promise.all([technicianByEmail("amit@example.com"), technicianByEmail("ravi@example.com")]);
        const asAmit = await technicianSignIn("amit@example.com");
        await owner("POST", `${url}/assign`, { technicianId: ravi.id, arrivalAt: arrivalAt(3) });
        await owner("POST", `${url}/assign`, { technicianId: amit.id, arrivalAt: arrivalAt(3) });
        expect((await owner("PUT", `${url}/edit`, { date: day(4), time: "04:00 PM" })).code).toBe(400);

        const asked = await asAmit("POST", `/api/technician/jobs/${booking.id}/reassign`, { reason: "My bike broke down" });
        expect(asked.json.data.reassignRequested).toBe(true);
        expect((await asAmit("POST", `/api/technician/jobs/${booking.id}/reassign`, { reason: "My bike broke down" })).code).toBe(409);
        await owner("POST", `${url}/assign`, { technicianId: amit.id, arrivalAt: arrivalAt(3) });

        const before = await owes(amit.id);
        await finish(asAmit, booking.id, 777, 0);
        expect(await owes(amit.id)).toBeCloseTo(before + 155.4, 2);
        const fix = { laborAmount: 600, partsAmount: 100, amountCollected: 700, note: "Typed the wrong amount" };
        await owner("PUT", `${url}/amounts`, fix);
        await owner("PUT", `${url}/amounts`, fix); // saving the same correction again must not change anything
        expect(await owes(amit.id)).toBeCloseTo(before + 120, 2);
    });

    test("a co-admin's store: the technician owes the store and the store owes the owner", async () => {
        const booking = await book("Pilibhit");
        const imran = await technicianByEmail("imran@example.com");
        expect(booking.storeId).toBe(imran.storeId);
        const [tech, store] = [await owes(imran.id), await storeOwes(imran.storeId)];
        expect((await manager("POST", `/api/admin/bookings/${booking.id}/assign`, { technicianId: imran.id, arrivalAt: arrivalAt() })).code).toBe(200);
        await finish(await technicianSignIn("imran@example.com"), booking.id, 999, 0);
        expect(await owes(imran.id)).toBeCloseTo(tech + 199.8, 2);
        expect(await storeOwes(imran.storeId)).toBeCloseTo(store + 99.9, 2);

        expect((await manager("POST", `/api/admin/stores/${imran.storeId}/ledger`, { kind: "PAYMENT", amount: 50 })).code).toBe(403);
        expect((await owner("POST", `/api/admin/stores/${imran.storeId}/ledger`, { kind: "PAYMENT", amount: 50 })).json.data.balance).toBeCloseTo(
            store + 49.9,
            2,
        );
        expect(
            (await manager("POST", `/api/admin/finance/technicians/${imran.id}/entries`, { kind: "OFFICE_PAYMENT", amount: 99.8 })).json.data.balance,
        ).toBeCloseTo(tech + 100, 2);
    });
});

describe("what a customer may not do", () => {
    test("change a booking with only the phone number, or with another booking's reference", async () => {
        const service = await db.service.findFirstOrThrow({ where: { isActive: true } });
        const body = await order({ items: [{ serviceId: service.id, qty: 2 }] });
        const refs: string[] = (await call("POST", "/api/bookings/batch", body)).json.data.bookings.map((b: { bookingRef: string }) => b.bookingRef);
        const listed = (await call("POST", "/api/bookings/track", { mobile: body.mobile })).json.data;
        const first = await db.booking.findUniqueOrThrow({ where: { bookingRef: refs[0] } });
        expect(listed.map((b: { id: string }) => b.id)).toContain(first.id);

        const extra = { rating: 1, issue: "It is not working again" };
        for (const path of ["cancel", "review", "warranty-claim"]) {
            const send = (ref: Record<string, unknown>) =>
                call("POST", `/api/bookings/${path}`, { mobile: body.mobile, bookingId: first.id, ...extra, ...ref });
            expect((await send({})).json.status).toBe("error");
            for (const bookingRef of [first.id.slice(0, 20), "PCC-ZZZZZZ", refs[1]])
                expect((await send({ bookingRef })).json.code, `${path} ${bookingRef}`).toBe("not_found");
        }
        expect(await db.booking.count({ where: { mobile: body.mobile, status: "NEW" } })).toBe(2);
        // The right one works, typed the way people type.
        const typed = refs[0].replace("PCC-", "").toLowerCase();
        expect((await call("POST", "/api/bookings/cancel", { mobile: body.mobile, bookingId: first.id, bookingRef: typed })).json.status).toBe("success");
        expect((await db.booking.findUniqueOrThrow({ where: { bookingRef: refs[1] } })).status).toBe("NEW");
    });

    test.each([
        ["a past day", { date: day(-1) }],
        ["a day too far ahead", { date: day(60) }],
        ["a made-up time", { time: "03:17 AM" }],
        ["a bad mobile number", { mobile: "12345" }],
        ["a bad pincode", { pincode: "12" }],
        ["an unknown district", { serviceAreaId: "nope" }],
        ["an unknown service", { items: [{ serviceId: "nope", qty: 1 }] }],
        ["a negative quantity", { items: [{ serviceId: "nope", qty: -1 }] }],
        ["too many units", { items: Array.from({ length: 3 }, () => ({ serviceId: "nope", qty: 5 })) }],
        ["an empty cart", { items: [] }],
    ])("book with %s", async (_name, change) => {
        const body = await order(change);
        expect((await call("POST", "/api/bookings/batch", body)).code).toBe(400);
        expect(await db.booking.count({ where: { mobile: body.mobile } })).toBe(0);
    });

    test("cancel someone else's booking, or cancel after the technician set off", async () => {
        const booking = await book();
        expect((await call("POST", "/api/bookings/cancel", { bookingRef: booking.bookingRef, mobile: newMobile() })).json.code).toBe("not_found");
        const ravi = await technicianByEmail("ravi@example.com");
        await owner("POST", `/api/admin/bookings/${booking.id}/assign`, { technicianId: ravi.id, arrivalAt: arrivalAt() });
        await (
            await technicianSignIn("ravi@example.com")
        )("PUT", `/api/technician/jobs/${booking.id}/status`, { status: "ARRIVING", etaMinutes: 15 });
        expect((await call("POST", "/api/bookings/cancel", { bookingRef: booking.bookingRef, mobile: booking.mobile })).json.code).toBe("not_cancellable");
    });

    test("cancel in time works once", async () => {
        const booking = await book();
        const key = { bookingRef: booking.bookingRef.toLowerCase(), mobile: booking.mobile, reason: "Plans changed" };
        expect((await call("POST", "/api/bookings/cancel", key)).json.status).toBe("success");
        expect((await call("POST", "/api/bookings/cancel", key)).json.code).toBe("not_cancellable");
        expect(await db.bookingStatusHistory.count({ where: { bookingId: booking.id, toStatus: "CANCELLED" } })).toBe(1);
    });

    test("book from a blocked number", async () => {
        const body = await order();
        expect((await owner("POST", `/api/admin/customers/${body.mobile}/block`, { reason: "Fake orders" })).code).toBe(200);
        expect((await call("POST", "/api/bookings/batch", body)).json.code).toBe("blocked");
        expect((await owner("DELETE", `/api/admin/customers/${body.mobile}/block`)).code).toBe(200);
        expect((await call("POST", "/api/bookings/batch", body)).code).toBe(200);
    });
});

describe("running the business", () => {
    test("a new service appears on the website, and disappears when hidden", async () => {
        const name = `Flow Service ${Date.now() % 100000}`;
        const input = {
            applianceCategory: "AC",
            applianceSubTypes: ["Split"],
            serviceType: name,
            price: 1234,
            warrantyDurationDays: 30,
            image: "",
            desc: ["Test"],
            isActive: true,
        };
        expect((await owner("POST", "/api/services", { ...input, image: "https://example.com/a.jpg" })).code).toBe(400);
        const made = await owner("POST", "/api/services", input);
        expect(made.code, JSON.stringify(made.json)).toBe(200);
        expect((await owner("POST", "/api/services", input)).code).toBe(409);
        const id = made.json.data[0].id;
        await call("GET", "/home");
        expect((await call("GET", "/home")).json.text).toContain(name);
        expect((await owner("PATCH", `/api/services/${id}`, { isActive: false })).code).toBe(200);
        await call("GET", "/home");
        expect((await call("GET", "/home")).json.text).not.toContain(name);
        expect((await call("POST", "/api/bookings/batch", await order({ items: [{ serviceId: id, qty: 1 }] }))).json.code).toBe("service_unavailable");
        expect((await owner("DELETE", `/api/services/${id}`)).code).toBe(200);
    });

    test("a technician who marked the day off needs a second yes", async () => {
        const sanjay = await technicianByEmail("sanjay@example.com");
        const asSanjay = await technicianSignIn("sanjay@example.com");
        expect((await asSanjay("PUT", "/api/technician/availability", { date: day(5), available: false })).code).toBe(200);
        const booking = await book();
        const url = `/api/admin/bookings/${booking.id}/assign`;
        expect((await owner("POST", url, { technicianId: sanjay.id, arrivalAt: arrivalAt(5) })).json.code).toBe("technician_off");
        expect((await owner("POST", url, { technicianId: sanjay.id, arrivalAt: arrivalAt(5), acknowledgeOff: true })).code).toBe(200);
    });

    test("expenses and the finance summary add up", async () => {
        const read = async () => (await owner("GET", "/api/admin/finance/summary?range=today")).json.data.summary.expenses as number;
        const before = await read();
        const made = await owner("POST", "/api/admin/finance/expenses", { category: "Fuel", amount: 123.45, date: day(0), type: "EXPENSE" });
        expect(made.json.status).toBe("success");
        expect(await read()).toBeCloseTo(before + 123.45, 2);
        expect((await owner("DELETE", `/api/admin/finance/expenses/${made.json.data.id}`)).code).toBe(200);
        expect(await read()).toBeCloseTo(before, 2);
    });

    test("every admin and technician screen's data loads", async () => {
        const tech = await technicianSignIn("ravi@example.com");
        for (const path of [
            "dashboard",
            "badges",
            "bookings?group=all",
            "customers",
            "customers/blocked",
            "technicians",
            "technicians/availability",
            "stores",
            "settings",
            "reviews",
            "warranty-claims",
            "notifications",
            "notifications/templates",
            "activity",
            "finance/summary",
            "finance/expenses",
            "me",
        ]) {
            expect((await owner("GET", `/api/admin/${path}`)).code, path).toBe(200);
        }
        for (const path of ["jobs", "earnings", "me", "availability"]) expect((await tech("GET", `/api/technician/${path}`)).code, path).toBe(200);
    });
});
