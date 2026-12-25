import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { anyService, db, technicianByEmail } from "../flows/client";
import { LAPTOP, PHONE, RAVI, expect, test, addCookies } from "./fixtures";

// Opens every screen on a phone and a laptop. It must load without errors, fit the width, and pass the axe accessibility rules.
// Problems that were there when this check was added are listed in known-issues.json, so only a NEW problem fails.
// After fixing some, delete the file's contents down to {} and run: UPDATE_KNOWN_ISSUES=1 npm run test:browser -- screens

type Ids = { service: string; booking: string; mobile: string; technician: string; job: string; store: string };
const SCREENS: Record<string, (ids: Ids) => string> = {
    "/home": () => "/home",
    "/about": () => "/about",
    "/[district]": () => "/bareilly",
    "/[district]/[category]": () => "/bareilly/ac-repair-service",
    "/services/[id]": (i) => `/services/${i.service}`,
    "/cart": () => "/cart",
    "/checkout": () => "/checkout",
    "/track": () => "/track",
    "/guarantee-terms": () => "/guarantee-terms",
    "/privacy": () => "/privacy",
    "/terms": () => "/terms",
    "/offline": () => "/offline",
    "/login": () => "/login",
    "/admin/activity": () => "/admin/activity",
    "/admin/bookings": () => "/admin/bookings",
    "/admin/bookings/[id]": (i) => `/admin/bookings/${i.booking}`,
    "/admin/bookings/new": () => "/admin/bookings/new",
    "/admin/customers": () => "/admin/customers",
    "/admin/customers/[mobile]": (i) => `/admin/customers/${i.mobile}`,
    "/admin/dashboard": () => "/admin/dashboard",
    "/admin/finance": () => "/admin/finance",
    "/admin/finance/expenses": () => "/admin/finance/expenses",
    "/admin/finance/technicians/[id]": (i) => `/admin/finance/technicians/${i.technician}`,
    "/admin/notifications": () => "/admin/notifications",
    "/admin/reviews": () => "/admin/reviews",
    "/admin/service-areas": () => "/admin/service-areas",
    "/admin/services": () => "/admin/services",
    "/admin/services/[id]": (i) => `/admin/services/${i.service}`,
    "/admin/services/new": () => "/admin/services/new",
    "/admin/settings": () => "/admin/settings",
    "/admin/stores": () => "/admin/stores",
    "/admin/stores/[id]": (i) => `/admin/stores/${i.store}`,
    "/admin/technicians": () => "/admin/technicians",
    "/admin/technicians/[id]": (i) => `/admin/technicians/${i.technician}`,
    "/admin/technicians/[id]/edit": (i) => `/admin/technicians/${i.technician}/edit`,
    "/admin/technicians/new": () => "/admin/technicians/new",
    "/admin/warranty": () => "/admin/warranty",
    "/technician": () => "/technician",
    "/technician/earnings": () => "/technician/earnings",
    "/technician/jobs/[id]": (i) => `/technician/jobs/${i.job}`,
    "/technician/login": () => "/technician/login",
    "/technician/profile": () => "/technician/profile",
};
// These only send people on to another screen.
const REDIRECTS = ["/", "/admin", "/booknow", "/refer"];
// These catch wrong addresses. links.spec.ts checks them.
const NOT_FOUND = ["/admin/[...missing]", "/technician/[...missing]"];
// Somebody who is logged in already is sent past the login pages.
const isLogin = (name: string) => name.endsWith("/login");

const KNOWN_FILE = join(__dirname, "known-issues.json");
const readKnown = (): Record<string, string[]> => (existsSync(KNOWN_FILE) ? JSON.parse(readFileSync(KNOWN_FILE, "utf8")) : {});

let ids: Ids;
test.beforeAll(async () => {
    const ravi = await technicianByEmail(RAVI.email);
    const [service, booking, job, store] = await Promise.all([
        anyService(),
        db.booking.findFirstOrThrow({ where: { status: "COMPLETED", technicianId: { not: null } }, orderBy: { createdAt: "asc" } }),
        db.booking.findFirstOrThrow({ where: { technicianId: ravi.id }, orderBy: { createdAt: "asc" } }),
        db.store.findFirstOrThrow({ where: { isMain: false } }),
    ]);
    ids = { service: service.id, booking: booking.id, mobile: booking.mobile, technician: ravi.id, job: job.id, store: store.id };
});
test.afterAll(() => db.$disconnect());

test("every screen in the app is on this list", () => {
    const found = readdirSync("src/app", { recursive: true, encoding: "utf8" })
        .filter((f) => /(^|\/)page\.tsx$/.test(f))
        .map((f) => `/${f.replace(/\/?page\.tsx$/, "").replace(/\([^)]*\)\/?/g, "")}`.replace(/(.)\/$/, "$1"));
    expect(found.sort()).toEqual([...Object.keys(SCREENS), ...REDIRECTS, ...NOT_FOUND].sort());
});

for (const from of REDIRECTS) {
    test(`${from} sends people on`, async ({ openPage, cookies }) => {
        const page = await openPage(PHONE);
        await addCookies(page, cookies);
        await page.goto(from);
        await expect(page).not.toHaveURL((url) => url.pathname === from);
    });
}

async function settled(page: Page) {
    // A quiet network is only a hint: the browser sometimes drops a background preload and then never counts as quiet.
    // What decides is that nothing on the screen says it is still loading.
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
    await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
}

// Width and height of small and large phones, a phone on its side, tablets both ways, laptops and a big monitor.
const DEVICES = [
    [320, 568],
    [360, 740],
    [430, 932],
    [844, 390],
    [600, 960],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
];

// What a person would see as broken: the page slides sideways, words or buttons are past the edge or cut off.
// On a phone, also a box with letters under 16px, because an iPhone then zooms the page in when it is tapped.
function misfits() {
    const width = document.documentElement.clientWidth;
    const found = new Set<string>();
    if (document.documentElement.scrollWidth > width) found.add("the page slides sideways");
    const slides = (e: Element | null): boolean =>
        !!e &&
        ((/auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth && !e.matches(".admin-main, body, html")) ||
            slides(e.parentElement));
    for (const e of document.querySelectorAll<HTMLElement>("body *")) {
        const box = e.getBoundingClientRect();
        const style = getComputedStyle(e);
        if (box.width < 3 || style.visibility === "hidden" || e.closest("[aria-hidden=true]")) continue;
        const name = `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.innerText || e.id).trim().slice(0, 40)}"`;
        const field = e.matches("input:not([type=checkbox], [type=radio], [type=file], [type=hidden]), select, textarea");
        const words = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
        if ((words || field || e.matches("button, a")) && (box.right > width + 1 || box.left < -1) && !slides(e.parentElement))
            found.add(`past the edge: ${name}`);
        if (words && style.overflowX === "hidden" && style.textOverflow !== "ellipsis" && e.scrollWidth > e.clientWidth + 1) found.add(`cut off: ${name}`);
        if (field && width < 768 && parseFloat(style.fontSize) < 16) found.add(`letters under 16px: ${name}`);
    }
    return [...found];
}

for (const [name, path] of Object.entries(SCREENS)) {
    test(`${name} fits every device`, async ({ openPage, cookies }) => {
        const page = await openPage({ width: 320, height: 568 });
        if (!isLogin(name)) await addCookies(page, cookies);
        await page.addInitScript((id) => localStorage.setItem("pcc_cart", JSON.stringify([{ serviceId: id, qty: 1 }])), ids.service);
        await page.goto(path(ids));
        await settled(page);
        const problems: Record<string, string[]> = {};
        for (const [width, height] of DEVICES) {
            await page.setViewportSize({ width, height });
            await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
            const found = await page.evaluate(misfits);
            if (found.length) problems[`${width}x${height}`] = found;
        }
        expect(problems).toEqual({});
    });
}

for (const [name, path] of Object.entries(SCREENS)) {
    for (const [size, viewport] of Object.entries({ phone: PHONE, laptop: LAPTOP })) {
        test(`${name} on a ${size}`, async ({ openPage, cookies }) => {
            const page = await openPage(viewport);
            if (!isLogin(name)) await addCookies(page, cookies);
            // Nothing may be fading while colours are measured.
            await page.emulateMedia({ reducedMotion: "reduce" });
            await page.addInitScript((id) => localStorage.setItem("pcc_cart", JSON.stringify([{ serviceId: id, qty: 1 }])), ids.service);

            const target = path(ids);
            const response = await page.goto(target);
            expect(response?.status()).toBe(200);
            await settled(page);
            expect(new URL(page.url()).pathname).toBe(target);
            await expect(page.getByRole("heading", { level: 1 })).not.toHaveCount(0);

            const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(tooWide, "pixels wider than the screen").toBeLessThanOrEqual(0);

            const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
            // Names a problem by its rule and the element's classes, which stay the same whatever data is on the screen.
            const problems = [
                ...new Set(
                    violations.flatMap((v) =>
                        v.nodes.map((n) => `${v.id}: ${n.html.match(/^<[\w-]+/)?.[0] ?? ""} ${n.html.match(/^[^>]*?\sclass="([^"]*)"/)?.[1] ?? ""}`.trim()),
                    ),
                ),
            ].sort();

            const known = readKnown();
            if (process.env.UPDATE_KNOWN_ISSUES) {
                const all = [...new Set([...(known[name] ?? []), ...problems])].sort();
                if (all.length) writeFileSync(KNOWN_FILE, `${JSON.stringify(Object.fromEntries(Object.entries({ ...known, [name]: all }).sort()), null, 2)}\n`);
                return;
            }
            expect(
                problems.filter((p) => !known[name]?.includes(p)),
                "new accessibility problems",
            ).toEqual([]);
        });
    }
}
