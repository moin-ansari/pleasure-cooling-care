import { OWNER, call, signIn, technicianSignIn } from "../flows/client";
import { LAPTOP, RAVI, addCookies, expect, test } from "./fixtures";

// Where every link leads, and what happens at addresses that are wrong or need a login.

const goesTo = async (path: string, cookie?: string) => {
    const r = await call("GET", path, undefined, cookie ? { cookie } : undefined);
    return `${r.code} ${(r.headers.get("location") ?? "").replace(/^https?:\/\/[^/]+/, "")}`.trim();
};

test("old and short addresses lead to the right page", async () => {
    expect(await goesTo("/")).toBe("307 /home");
    expect(await goesTo("/services")).toBe("307 /home#services");
    expect(await goesTo("/admin")).toBe("307 /login");
    expect(await goesTo("/technician")).toBe("307 /technician/login");
    expect(await goesTo("/admin/bookings")).toBe("307 /login?next=%2Fadmin%2Fbookings");
    expect(await goesTo("/technician/earnings")).toBe("307 /technician/login?next=%2Ftechnician%2Fearnings");
});

test("a wrong address answers 'not found', also to search engines", async () => {
    for (const path of ["/nocity", "/bareilly/nothing", "/services/nothing", "/api/nothing", "/a/b/c"])
        expect(`${path} ${await goesTo(path)}`).toBe(`${path} 404`);
});

test("a login leads back to the page that was asked for", async ({ openPage }) => {
    const page = await openPage(LAPTOP);
    await page.goto("/admin/customers");
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByLabel("Email").fill(OWNER.email);
    await page.getByLabel("Password").fill(OWNER.password);
    await page.getByRole("button", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/admin\/customers$/);
    // Logged in already, so the login page is skipped.
    await page.goto("/login");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
});

test("a technician's login leads back to the page that was asked for", async ({ openPage }) => {
    const page = await openPage(LAPTOP);
    await page.goto("/technician/earnings");
    await page.getByLabel("Work email").fill(RAVI.email);
    await page.getByLabel("PIN").fill(RAVI.pin);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/technician\/earnings$/);
    await page.goto("/technician/login");
    await expect(page).toHaveURL(/\/technician$/);
});

test("a login link cannot send people to another site", async ({ openPage }) => {
    const page = await openPage(LAPTOP);
    await page.goto("/technician/login?next=https://example.com/");
    await page.getByLabel("Work email").fill(RAVI.email);
    await page.getByLabel("PIN").fill(RAVI.pin);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/technician$/);
});

test("wrong addresses inside a portal stay in that portal", async ({ openPage, cookies }) => {
    const page = await openPage(LAPTOP);
    await addCookies(page, cookies);
    for (const [path, home] of [
        ["/admin/nothing/here", "/admin/dashboard"],
        ["/technician/nothing", "/technician"],
    ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
        await page.getByRole("link", { name: /^Go to/ }).click();
        await expect(page).toHaveURL(new RegExp(`${home}$`));
    }
});

// Follows every link from the first page of each site, up to 4 of the same kind, such as 4 bookings.
const KINDS = 4;
const START = { customer: "/home", admin: "/admin/dashboard", technician: "/technician" };
for (const [who, start] of Object.entries(START)) {
    test(`every link on the ${who} site works`, async ({ openPage }) => {
        test.setTimeout(120_000);
        // The activity log also lists things that were deleted later. Their screens say so.
        const page = await openPage(LAPTOP, who === "admin" ? /404/ : undefined);
        if (who !== "customer") {
            const { cookie } = who === "admin" ? await signIn(OWNER) : await technicianSignIn(RAVI.email);
            await addCookies(page, { owner: cookie, technician: cookie });
        }
        const seen = new Set([start]);
        const kinds: Record<string, number> = {};
        const broken: string[] = [];
        for (const path of seen) {
            const response = await page.goto(path);
            await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
            await expect(page.locator("h1").first(), `heading of ${path}`).toBeVisible();
            if (response?.status() !== 200) broken.push(`${path}: ${response?.status()}`);
            const links = await page.evaluate(() =>
                [...document.querySelectorAll("a")].map((a) => ({
                    words: a.innerText.trim() || a.getAttribute("aria-label") || "",
                    href: a.getAttribute("href"),
                    // A link to a place on this page needs that place to be there.
                    lost: a.origin === location.origin && a.pathname === location.pathname && !!a.hash && !document.getElementById(a.hash.slice(1)),
                })),
            );
            for (const { words, href, lost } of links) {
                if (!href || href === "#" || lost) broken.push(`${path}: "${words}" leads nowhere (${href})`);
                if (!words) broken.push(`${path}: a link without a name (${href})`);
                if (!href?.startsWith("/")) continue;
                const next = href.split("#")[0];
                const kind = next.replace(/\/(c[a-z0-9]{20,}|\d{10})/g, "/one");
                if (seen.has(next) || (kinds[kind] = (kinds[kind] ?? 0) + 1) > KINDS) continue;
                seen.add(next);
            }
        }
        expect(broken).toEqual([]);
        expect(seen.size).toBeGreaterThan(3);
    });
}

test("home page on a phone: the slide dots and View all can be tapped", async ({ openPage }) => {
    const page = await openPage({ width: 390, height: 844 });
    await page.goto("/home");
    const dot = page.getByRole("tab", { name: "Show ac slide" });
    await dot.click();
    await expect(dot).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: /View all/ }).click();
    await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById("services")!.getBoundingClientRect().top))).toBeLessThan(200);
});
