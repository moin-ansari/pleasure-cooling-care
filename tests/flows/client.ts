import { randomInt, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { addDaysToDateString, istDateString } from "../../src/lib/time";

export const BASE = process.env.FLOWS_BASE_URL ?? "";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE) || !/@127\.0\.0\.1:/.test(process.env.DATABASE_URL ?? "")) {
    throw new Error("These tests change data. Run them with `npm run test:flows`, which makes its own throwaway database.");
}

export const db = new PrismaClient();
export const OWNER = { email: "owner@example.com", password: process.env.FLOWS_OWNER_PASSWORD ?? "" };
export const MANAGER = { email: "pilibhit@example.com", password: "Password#123" };
export const PIN = "123456";

export const day = (offset: number) => addDaysToDateString(istDateString(), offset);
export const arrivalAt = (offset = 1) => `${day(offset)}T11:00`;
export const newMobile = () => `9${String(randomInt(1e9)).padStart(9, "0")}`;
const newIp = () => `10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}`;

export interface Reply {
    code: number;
    json: any;
    headers: Headers;
}

// Every call comes from a fresh address unless one is given, so the app's own rate limits do not stop the tests.
export async function call(
    method: string,
    path: string,
    body?: unknown,
    options: { cookie?: string; ip?: string; headers?: Record<string, string> } = {},
): Promise<Reply> {
    const isForm = body instanceof FormData;
    const res = await fetch(BASE + path, {
        method,
        redirect: "manual",
        headers: {
            "x-forwarded-for": options.ip ?? newIp(),
            ...(options.cookie ? { cookie: options.cookie } : {}),
            ...(body !== undefined && !isForm ? { "content-type": "application/json" } : {}),
            ...options.headers,
        },
        body: body === undefined ? undefined : isForm ? body : typeof body === "string" ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = { text };
    }
    return { code: res.status, json, headers: res.headers };
}

const cookieOf = (r: Reply) => (r.headers.getSetCookie()[0] ?? "").split(";")[0];

export async function signIn(who: { email: string; password: string }) {
    const r = await call("POST", "/api/users/login", who);
    if (r.json.status !== "success") throw new Error(`login failed: ${JSON.stringify(r.json)}`);
    const cookie = cookieOf(r);
    return Object.assign((method: string, path: string, body?: unknown) => call(method, path, body, { cookie }), { cookie });
}

export async function technicianSignIn(email: string, pin = PIN) {
    const r = await call("POST", "/api/technician/login", { email, pin });
    if (r.json.status !== "success") throw new Error(`technician login failed: ${JSON.stringify(r.json)}`);
    const cookie = cookieOf(r);
    return Object.assign((method: string, path: string, body?: unknown) => call(method, path, body, { cookie }), { cookie });
}

export async function anyService(category = "AC") {
    return db.service.findFirstOrThrow({ where: { isActive: true, applianceCategory: category as never }, orderBy: { price: "asc" } });
}

export async function order(overrides: Record<string, unknown> = {}, district = "Bareilly") {
    const [service, area] = await Promise.all([anyService(), db.serviceArea.findFirstOrThrow({ where: { district } })]);
    return {
        customerName: "Flow Customer",
        mobile: newMobile(),
        town: "Civil Lines",
        pincode: "243001",
        streetAddress: "12 Test Road",
        date: day(1),
        time: "12:00 PM",
        serviceAreaId: area.id,
        items: [{ serviceId: service.id, qty: 1 }],
        idempotencyKey: randomUUID(),
        ...overrides,
    };
}

// Places an order as a customer and returns the saved booking.
export async function book(district = "Bareilly") {
    const body = await order({}, district);
    const r = await call("POST", "/api/bookings/batch", body);
    if (r.code !== 200) throw new Error(`booking failed: ${JSON.stringify(r.json)}`);
    return db.booking.findUniqueOrThrow({ where: { bookingRef: r.json.data.bookings[0].bookingRef } });
}

export const technicianByEmail = (workEmail: string) => db.technician.findUniqueOrThrow({ where: { workEmail } });
export const owes = async (technicianId: string) =>
    Number((await db.ledgerEntry.aggregate({ _sum: { amount: true }, where: { technicianId } }))._sum.amount ?? 0);
export const storeOwes = async (storeId: string) =>
    Number((await db.storeLedgerEntry.aggregate({ _sum: { amount: true }, where: { storeId } }))._sum.amount ?? 0);
