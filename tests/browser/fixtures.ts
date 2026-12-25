import { randomInt } from "node:crypto";
import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import { BASE, OWNER, PIN, signIn, technicianSignIn } from "../flows/client";

export { expect };
export const PHONE = { width: 390, height: 844 };
export const LAPTOP = { width: 1280, height: 800 };
export const RAVI = { email: "ravi@example.com", pin: PIN };

// Each browser gets its own address, so the app's limits on repeated attempts do not stop the tests.
const address = () => ({ "x-forwarded-for": `10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}` });

// `expected`: browser errors a test causes on purpose, such as a lost connection.
type OpenPage = (viewport: { width: number; height: number }, expected?: RegExp) => Promise<Page>;
type Cookies = { owner: string; technician: string };

export const test = base.extend<{ openPage: OpenPage }, { cookies: Cookies }>({
    // Fails the test when the page reports any error: a crash, a blocked script, a mismatch between server and browser.
    openPage: async ({ browser }, provide) => {
        const problems: string[] = [];
        const contexts: BrowserContext[] = [];
        await provide(async (viewport, expected) => {
            const context = await browser.newContext({ viewport, extraHTTPHeaders: address() });
            contexts.push(context);
            const page = await context.newPage();
            page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
            page.on("console", (m) => m.type() === "error" && !expected?.test(m.text()) && problems.push(`${page.url()}: ${m.text()}`));
            return page;
        });
        for (const context of contexts) await context.close();
        expect(problems, "errors reported by the browser").toEqual([]);
    },
    cookies: [
        async ({}, provide) => {
            const owner = await signIn(OWNER);
            const technician = await technicianSignIn(RAVI.email);
            await provide({ owner: owner.cookie, technician: technician.cookie });
        },
        { scope: "worker" },
    ],
});

export async function addCookies(page: Page, cookies: Cookies) {
    const url = BASE.replace("127.0.0.1", "localhost");
    await page.context().addCookies(
        Object.values(cookies).map((c) => {
            const at = c.indexOf("=");
            return { name: c.slice(0, at), value: c.slice(at + 1), url };
        }),
    );
}
