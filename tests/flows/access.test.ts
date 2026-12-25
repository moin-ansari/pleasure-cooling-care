// Who may see and do what. The route list is read from the source folder, so a new route is covered automatically.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { arrivalAt, book, call, db, MANAGER, OWNER, order, PIN, signIn, technicianByEmail, technicianSignIn } from "./client";

type Caller = Awaited<ReturnType<typeof signIn>>;
let owner: Caller;
let manager: Caller;
beforeAll(async () => {
    [owner, manager] = await Promise.all([signIn(OWNER), signIn(MANAGER)]);
});
afterAll(() => db.$disconnect());

const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? walk(path.join(dir, f)) : [path.join(dir, f)]));
const routes = walk("src/app/api")
    .filter((f) => f.endsWith("route.ts"))
    .flatMap((f) =>
        Array.from(readFileSync(f, "utf8").matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)/g), (m) => ({
            method: m[1],
            url: f
                .replace("src/app", "")
                .replace("/route.ts", "")
                .replace(/\[\w+\]/g, "some-id"),
        })),
    );

const PUBLIC = new Set([
    "POST /api/bookings",
    "POST /api/bookings/batch",
    "POST /api/bookings/cancel",
    "POST /api/bookings/reschedule",
    "POST /api/bookings/review",
    "POST /api/bookings/track",
    "POST /api/bookings/warranty-claim",
    "GET /api/services",
    "GET /api/services/some-id",
    "GET /api/service-areas",
    "POST /api/users/login",
    "POST /api/users/logout",
    "POST /api/technician/login",
    "POST /api/technician/logout",
]);
const closed = routes.filter((r) => !PUBLIC.has(`${r.method} ${r.url}`));

describe("without the right login", () => {
    test("the list of routes was found", () => expect(closed.length).toBeGreaterThan(45));

    test.each(closed)("$method $url refuses a stranger", async ({ method, url }) => {
        expect((await call(method, url, method === "GET" ? undefined : {})).code).toBe(401);
    });

    test("a technician's session opens no admin route, and a forged one opens nothing", async () => {
        const { cookie } = await technicianSignIn("ravi@example.com");
        const token = cookie.split("=")[1];
        const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from('{"id":"x"}').toString("base64url")}.`;
        for (const r of closed.filter((c) => !c.url.startsWith("/api/technician"))) {
            for (const t of [token, none])
                expect((await call(r.method, r.url, r.method === "GET" ? undefined : {}, { cookie: `actechtoken=${t}` })).code, r.url).toBe(401);
        }
        expect((await call("GET", "/api/technician/jobs", undefined, { cookie: `techtoken=${none}` })).code).toBe(401);
    });

    test("hidden services and store details need an admin", async () => {
        expect((await call("GET", "/api/services?all=true")).code).toBe(401);
        expect((await call("GET", "/api/service-areas?all=true")).code).toBe(401);
    });
});

describe("a co-admin stays inside their own store", () => {
    test("cannot read or change the main store's records", async () => {
        const booking = await book("Bareilly");
        const [ravi, main, mine] = await Promise.all([
            technicianByEmail("ravi@example.com"),
            db.store.findFirstOrThrow({ where: { isMain: true } }),
            technicianByEmail("imran@example.com"),
        ]);
        const claim = await db.warrantyClaim.findFirstOrThrow({ where: { originalBooking: { storeId: main.id } } });
        const review = await db.review.findFirstOrThrow({ where: { technician: { storeId: main.id } } });
        const expense = await db.expense.findFirstOrThrow({ where: { storeId: null } });
        const message = await db.notificationLog.findFirst({ where: { storeId: main.id } });
        const b = `/api/admin/bookings/${booking.id}`;
        const t = `/api/admin/technicians/${ravi.id}`;
        const attempts: [string, string, unknown?][] = [
            ["GET", b],
            ["GET", `${b}/assignable`],
            ["POST", `${b}/assign`, { technicianId: mine.id, arrivalAt: arrivalAt() }],
            ["POST", `${b}/cancel`, { reason: "Not yours" }],
            ["PUT", `${b}/price`, { price: 1 }],
            ["PUT", `${b}/edit`, { town: "Elsewhere" }],
            ["POST", `${b}/note`, { note: "Hello there" }],
            ["PUT", `${b}/amounts`, { laborAmount: 1, partsAmount: 0, amountCollected: 1, note: "Nope" }],
            ["GET", t],
            ["GET", `${t}/profile`],
            ["GET", `${t}/id-proof`],
            ["DELETE", t],
            ["DELETE", `${t}/id-proof`],
            ["PUT", t, { name: "Changed", phone: ravi.phone, workEmail: ravi.workEmail, specializations: [], serviceAreaIds: [], isActive: false }],
            ["GET", `/api/admin/finance/technicians/${ravi.id}`],
            ["POST", `/api/admin/finance/technicians/${ravi.id}/entries`, { kind: "OFFICE_PAYMENT", amount: 5 }],
            ["PUT", `/api/admin/finance/expenses/${expense.id}`, { category: "Fuel", amount: 1, date: "2026-01-01", type: "EXPENSE" }],
            ["DELETE", `/api/admin/finance/expenses/${expense.id}`],
            ["GET", `/api/admin/stores/${main.id}/ledger`],
            ["GET", `/api/admin/customers/${booking.mobile}`],
            ["POST", `/api/admin/warranty-claims/${claim.id}/approve`, { arrivalAt: arrivalAt() }],
            ["POST", `/api/admin/warranty-claims/${claim.id}/reject`, { reason: "Not yours" }],
            ["PUT", `/api/admin/reviews/${review.id}`, { isPublic: false }],
            ...(message ? ([["POST", `/api/admin/notifications/${message.id}/resend`, {}]] as [string, string, unknown][]) : []),
        ];
        const snapshot = async () =>
            JSON.stringify(
                await Promise.all([
                    db.booking.findUnique({ where: { id: booking.id } }),
                    db.technician.findUnique({ where: { id: ravi.id }, select: { name: true, isActive: true, phone: true } }),
                    db.warrantyClaim.findUnique({ where: { id: claim.id } }),
                    db.review.findUnique({ where: { id: review.id } }),
                    db.expense.findUnique({ where: { id: expense.id } }),
                ]),
            );
        const before = await snapshot();
        for (const [method, url, body] of attempts) {
            const r = await manager(method, url, body);
            expect([403, 404], `${method} ${url} answered ${r.code} ${JSON.stringify(r.json).slice(0, 200)}`).toContain(r.code);
        }
        expect(await snapshot()).toBe(before);
    });

    test("lists contain only their own store, even when another city is asked for", async () => {
        const pilibhit = (await technicianByEmail("imran@example.com")).storeId;
        const bareilly = await db.serviceArea.findFirstOrThrow({ where: { district: "Bareilly" } });
        const login = await call("POST", "/api/users/login", MANAGER);
        const cookie = login.headers.getSetCookie()[0].split(";")[0];
        for (const headers of [{}, { "x-admin-city": bareilly.id }] as Record<string, string>[]) {
            const bookings = (await call("GET", "/api/admin/bookings?group=all", undefined, { cookie, headers })).json.data;
            expect(bookings.total).toBe(await db.booking.count({ where: { storeId: pilibhit } }));
            expect(new Set(bookings.items.map((b: { district: string }) => b.district))).toEqual(new Set(["Pilibhit"]));
            const technicians = (await call("GET", "/api/admin/technicians", undefined, { cookie, headers })).json.data;
            expect(JSON.stringify(technicians)).not.toContain("Ravi");
        }
    });

    test("cannot use owner-only functions", async () => {
        const store = { name: "Mine", technicianRatePercent: 1, ownerRatePercent: 0, flatAmount: 0 };
        const own = (await technicianByEmail("imran@example.com")).storeId;
        const service = await db.service.findFirstOrThrow();
        const attempts: [string, string, unknown?][] = [
            ["POST", "/api/admin/stores", store],
            ["PUT", `/api/admin/stores/${own}`, { ...store, isActive: true }],
            ["POST", "/api/admin/co-admins", { name: "Friend", email: "friend@example.com", password: "Password#1", storeId: own }],
            ["POST", "/api/services", {}],
            ["PATCH", `/api/services/${service.id}`, { price: 1 }],
            ["DELETE", `/api/services/${service.id}`],
            ["POST", "/api/services/bulk", {}],
            ["POST", "/api/service-areas", { state: "Uttar Pradesh", district: "Rampur", isActive: true }],
            ["PUT", "/api/admin/settings", { section: "cutoff", cancelBlockedFrom: "WORKING" }],
            ["PUT", "/api/admin/settings", { section: "ranks" }],
            ["GET", "/api/admin/activity"],
            ["GET", "/api/admin/customers/blocked"],
            ["GET", "/api/admin/notifications/templates"],
            ["POST", "/api/admin/customers/9111111101/block", {}],
        ];
        for (const [method, url, body] of attempts) expect((await manager(method, url, body)).code, `${method} ${url}`).toBe(403);
    });
});

describe("logins", () => {
    test("a new password or switching off ends a co-admin's login at once, and a changed PIN ends the technician's session", async () => {
        const store = await db.store.findFirstOrThrow({ where: { isMain: false } });
        const who = { email: `temp${Date.now()}@example.com`, password: "Temporary#1" };
        const made = await owner("POST", "/api/admin/co-admins", { name: "Temp Person", storeId: store.id, ...who });
        const change = (body: object) => owner("PUT", `/api/admin/co-admins/${made.json.data.id}`, { name: "Temp Person", storeId: store.id, ...body });
        const old = await signIn(who);
        expect((await old("GET", "/api/admin/me")).code).toBe(200);
        expect((await change({ isActive: true })).code).toBe(200);
        expect((await old("GET", "/api/admin/me")).code, "other changes keep the login").toBe(200);
        expect((await change({ isActive: true, newPassword: "Temporary#2" })).code).toBe(200);
        expect((await old("GET", "/api/admin/me")).code).toBe(401);
        expect((await call("POST", "/api/users/login", who)).json.status).toBe("failed");
        who.password = "Temporary#2";
        const temp = await signIn(who);
        expect((await temp("GET", "/api/admin/me")).code).toBe(200);
        await change({ isActive: false });
        expect((await temp("GET", "/api/admin/me")).code).toBe(401);
        expect((await call("POST", "/api/users/login", who)).json.status).toBe("failed");

        const area = await db.serviceArea.findFirstOrThrow({ where: { district: "Bareilly" } });
        const tech = {
            name: "Temp Technician",
            phone: "9800000001",
            workEmail: `tech${Date.now()}@example.com`,
            specializations: ["AC"],
            serviceAreaIds: [area.id],
            isActive: true,
        };
        const created = await owner("POST", "/api/admin/technicians", { ...tech, pin: "456789" });
        expect(created.code, JSON.stringify(created.json)).toBe(200);
        const session = await technicianSignIn(tech.workEmail, "456789");
        expect((await session("GET", "/api/technician/me")).code).toBe(200);
        await owner("PUT", `/api/admin/technicians/${created.json.data.id}`, { ...tech, newPin: "987654" });
        expect((await session("GET", "/api/technician/me")).code).toBe(401);

        // Wrong PINs lock the account even from different places, and the right PIN does not open it while locked.
        for (let i = 0; i < 6; i++) await call("POST", "/api/technician/login", { email: tech.workEmail, pin: "000000" });
        expect((await call("POST", "/api/technician/login", { email: tech.workEmail, pin: "987654" })).json.status).toBe("failed");
    });

    test("guessing is slowed, and a wrong email looks the same as a wrong password", async () => {
        const unknown = await call("POST", "/api/users/login", { email: "nobody@example.com", password: "x" });
        const wrong = await call("POST", "/api/users/login", { email: OWNER.email, password: "x" });
        expect(unknown.json).toEqual(wrong.json);
        const ip = "10.99.0.1";
        const codes = [];
        for (let i = 0; i < 7; i++) codes.push((await call("POST", "/api/users/login", { email: "guess@example.com", password: "x" }, { ip })).code);
        expect(codes.at(-1)).toBe(429);
    });

    test("session cookies cannot be read by scripts or sent over plain http", async () => {
        for (const r of [await call("POST", "/api/users/login", OWNER), await call("POST", "/api/technician/login", { email: "ravi@example.com", pin: PIN })]) {
            expect(r.headers.getSetCookie()[0]).toMatch(/HttpOnly/i);
            expect(r.headers.getSetCookie()[0]).toMatch(/Secure/i);
            expect(r.headers.getSetCookie()[0]).toMatch(/SameSite=lax/i);
        }
    });

    test("admin and technician pages send strangers to the login page", async () => {
        expect((await call("GET", "/admin/dashboard")).headers.get("location")).toContain("/login");
        expect((await call("GET", "/technician")).headers.get("location")).toContain("/technician/login");
    });
});

describe("hostile input", () => {
    test("order spam from one place is stopped, and the hidden bot field saves nothing", async () => {
        const codes = [];
        for (let i = 0; i < 7; i++) codes.push((await call("POST", "/api/bookings/batch", await order(), { ip: "10.99.0.2" })).code);
        expect(codes.at(-1)).toBe(429);
        const bot = await order({ website: "http://spam.example" });
        expect((await call("POST", "/api/bookings/batch", bot)).code).toBe(200);
        expect(await db.booking.count({ where: { mobile: bot.mobile } })).toBe(0);
    });

    test("database and script tricks are treated as plain text", async () => {
        const count = await db.booking.count();
        for (const q of ["' OR 1=1 --", "%'; DROP TABLE bookings; --", "\\", "%_%"])
            expect((await owner("GET", `/api/admin/bookings?group=all&q=${encodeURIComponent(q)}`)).code).toBe(200);
        expect(await db.booking.count()).toBeGreaterThanOrEqual(count);

        const done = await db.booking.findFirstOrThrow({
            where: { status: "COMPLETED", review: null, technicianId: { not: null }, completedAt: { gt: new Date(Date.now() - 10 * 86400000) } },
        });
        const r = await call("POST", "/api/bookings/review", {
            bookingRef: done.bookingRef,
            mobile: done.mobile,
            rating: 5,
            comment: '</script><script>alert("x")</script>',
        });
        expect(r.json.status).toBe("success");
        await call("GET", "/home");
        const page = (await call("GET", "/home")).json.text as string;
        expect(page).toContain("alert(");
        expect(page).not.toContain('<script>alert("x")');
    });

    test("broken requests never show internal details", async () => {
        for (const url of ["/api/bookings/batch", "/api/users/login", "/api/bookings/track"]) {
            const r = await call("POST", url, "{not json", { headers: { "content-type": "application/json" } });
            expect(JSON.stringify(r.json)).not.toMatch(/JSON|prisma|stack|at \w+ \(/i);
        }
    });

    test("only real pictures up to 2 MB are accepted", async () => {
        const send = (bytes: Uint8Array<ArrayBuffer>) => {
            const form = new FormData();
            form.set("file", new File([bytes], "photo.png", { type: "image/png" }));
            form.set("folder", "services");
            return owner("POST", "/api/admin/upload", form);
        };
        expect((await send(new TextEncoder().encode("<svg onload=alert(1)>"))).code).toBe(400);
        expect((await send(new Uint8Array(2 * 1024 * 1024 + 1))).code).toBe(413);
    });

    test("every page carries the security headers", async () => {
        const { headers } = await call("GET", "/home");
        expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
        expect(headers.get("x-content-type-options")).toBe("nosniff");
        expect(headers.get("strict-transport-security")).toBeTruthy();
        expect(headers.get("x-powered-by")).toBeNull();
    });
});
