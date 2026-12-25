import type { Page } from "@playwright/test";
import { OWNER, book, db, newMobile } from "../flows/client";
import { LAPTOP, PHONE, RAVI, expect, test } from "./fixtures";

// The real screens, used the way people use them.

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

async function track(page: Page, mobile: string) {
    await page.goto("/track");
    await page.getByLabel("Mobile number").fill(mobile);
    await button(page, "Show").click();
}

test("a job from booking to guarantee claim", async ({ openPage }) => {
    test.setTimeout(90_000);
    const customer = await openPage(PHONE);
    const owner = await openPage(LAPTOP);
    const technician = await openPage(PHONE);
    const mobile = newMobile();
    const name = `Journey ${mobile}`;

    // Geyser repair carries a guarantee.
    const service = await db.service.findFirstOrThrow({ where: { isActive: true, serviceType: "Geyser Repair", warrantyDurationDays: { gt: 0 } } });
    await customer.goto(`/services/${service.id}`);
    await customer.getByRole("button", { name: /^add/i }).first().click();
    await expect(customer.getByText("Added to cart")).toBeVisible();
    await customer.goto("/checkout");
    await button(customer, "Review order").click();
    await expect(customer.getByText("Enter your name")).toBeVisible();
    await customer.locator(`#co-problem-${service.id}`).selectOption("Water not heating");
    await customer.getByLabel("More about the problem").fill("since Monday");
    await customer.locator("#co-name").fill(name);
    await customer.locator("#co-mobile").fill(`+91 ${mobile}`);
    await customer.locator("#co-district").selectOption({ label: "Bareilly" });
    await customer.locator("#co-town").fill("Civil Lines");
    await customer.locator("#co-pincode").fill("243001");
    await customer.locator("#co-street").fill("5 Station Road");
    await button(customer, "Review order").click();
    await button(customer, "Confirm order").click();
    await expect(customer.getByText("Order received")).toBeVisible();
    const booking = await db.booking.findFirstOrThrow({ where: { mobile } });
    await expect(customer.getByText(booking.bookingRef)).toBeVisible();

    await owner.goto("/login");
    await owner.getByLabel("Email").fill(OWNER.email);
    await owner.getByLabel("Password").fill("wrong-one");
    await button(owner, "Login").click();
    await expect(owner.getByText("Invalid email or password")).toBeVisible();
    await owner.getByLabel("Password").fill(OWNER.password);
    await button(owner, "Login").click();
    await owner.waitForURL("**/admin/dashboard");
    await owner.goto(`/admin/bookings/${booking.id}`);
    await expect(owner.getByText("Water not heating: since Monday")).toBeVisible();
    await button(owner, "Confirm and assign technician").click();
    await owner.locator("label", { hasText: "Ravi Kumar" }).click();
    await button(owner, "Confirm and assign").click();
    await expect(button(owner, "Reassign or change arrival time")).toBeVisible();

    await technician.goto("/technician/login");
    await technician.locator("#tl-email").fill(RAVI.email);
    await technician.locator("#tl-pin").fill(RAVI.pin);
    await button(technician, "Log in").click();
    await technician.getByRole("tab", { name: /New/ }).click();
    await technician.getByText(name).click();
    await expect(technician.getByText("Water not heating: since Monday")).toBeVisible();
    await button(technician, "I'm on my way").click();
    await button(technician, "Confirm").click();
    await button(technician, "Start work").click();
    await button(technician, "Complete job").click();
    await technician.locator("#c-labor").fill("400");
    await technician.locator("#c-parts").fill("100");
    await expect(technician.locator("#c-collected")).toHaveValue("500");
    await button(technician, "Complete").click();
    await expect.poll(async () => (await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe("COMPLETED");

    await track(customer, mobile);
    await expect(customer.getByRole("region", { name: "Services done" }).getByRole("listitem").filter({ hasText: "You paid" })).toContainText("₹500");
    await expect(customer.getByText(booking.bookingRef)).toHaveCount(0);
    await button(customer, "Rate technician").click();
    await customer.getByRole("radio", { name: "5 stars" }).click();
    await customer.getByLabel("Booking reference").fill(booking.bookingRef.slice(4).toLowerCase());
    await button(customer, "Submit review").click();
    await expect(customer.getByText(/Your review/)).toBeVisible();
    await button(customer, "Claim guarantee").click();
    await customer.getByLabel("Booking reference").fill(booking.bookingRef);
    await customer.getByLabel("What is the problem?").fill("The water is cold again since morning");
    await button(customer, "Send claim").click();
    await expect(customer.getByText("Claim sent", { exact: true })).toBeVisible();

    await owner.goto("/admin/warranty");
    await expect(owner.getByText(booking.bookingRef).first()).toBeVisible();
});

test("the customer changes the visit on the tracking page", async ({ openPage }) => {
    const booking = await book();
    const page = await openPage(PHONE);
    await track(page, booking.mobile);
    await button(page, "Change time").click();
    const next = new Date(Date.now() + 5 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await page.locator("#move-date").fill(next);
    await page.locator("#move-time").selectOption("06:00 PM");
    await expect(button(page, "Change visit")).toBeDisabled();
    await page.getByLabel("Booking reference").fill(booking.bookingRef);
    await button(page, "Change visit").click();
    await expect(page.getByRole("region", { name: "Coming up" }).getByText(/6:00 pm/)).toBeVisible();
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).time).toBe("06:00 PM");
});

test("the technician closes a repair the customer did not want", async ({ openPage }) => {
    const booking = await book();
    const ravi = await db.technician.findUniqueOrThrow({ where: { workEmail: RAVI.email } });
    const service = await db.service.findFirstOrThrow({ where: { isActive: true, serviceType: "Geyser Repair" } });
    await db.booking.update({
        where: { id: booking.id },
        data: { status: "WORKING", technicianId: ravi.id, serviceId: service.id, serviceType: service.serviceType, applianceCategory: "GEYSER", price: 299 },
    });
    const page = await openPage(PHONE);
    await page.goto("/technician/login");
    await page.locator("#tl-email").fill(RAVI.email);
    await page.locator("#tl-pin").fill(RAVI.pin);
    await button(page, "Log in").click();
    await page.getByRole("tab", { name: /New/ }).waitFor();
    await page.goto(`/technician/jobs/${booking.id}`);
    await button(page, "Complete job").click();
    await button(page, "Customer said no").click();
    await expect(page.locator("#c-parts")).toHaveCount(0);
    await expect(page.locator("#c-collected")).toHaveValue("299");
    await button(page, "Complete").click();
    await expect(page.getByText("Customer did not go ahead")).toBeVisible();
    expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ repairDeclined: true, warrantyExpiresAt: null });
});

test("cancelling needs the right booking reference", async ({ openPage }) => {
    const booking = await book();
    const page = await openPage(PHONE);
    await track(page, booking.mobile);
    await button(page, "Cancel").click();
    await expect(button(page, "Yes, cancel")).toBeDisabled();
    await page.getByLabel("Booking reference").fill("PCC-ZZZZZZ");
    await button(page, "Yes, cancel").click();
    await expect(page.getByText(/does not match this booking/)).toBeVisible();
    await page.getByLabel("Booking reference").fill(booking.bookingRef);
    await button(page, "Yes, cancel").click();
    await expect(page.getByRole("region", { name: "Cancelled" }).getByRole("listitem")).toHaveCount(1);
});

test("the home page shows a few reviews and opens all of them in a window", async ({ openPage }) => {
    for (const [device, few] of [
        [PHONE, 3],
        [LAPTOP, 4],
    ] as const) {
        const page = await openPage(device);
        await page.goto("/home");
        const section = page.getByRole("region", { name: "What our customers say" });
        const reviews = section.getByRole("listitem");
        await expect(reviews).toHaveCount(few);
        await button(page, "Show more reviews").click();
        const all = page.getByRole("dialog", { name: "What our customers say" });
        // The page's own total: other tests add reviews to the database at the same time.
        const total = Number((await all.getByText(/from \d+ reviews/).textContent())!.match(/from (\d+)/)![1]);
        expect(total).toBeGreaterThan(few);
        await expect(all.getByRole("listitem")).toHaveCount(Math.min(total, 60));
        const last = all.getByRole("listitem").last();
        await expect(last).not.toBeInViewport();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport();
        await button(page, "Close reviews").click();
        await expect(all).toBeHidden();
        await expect(reviews).toHaveCount(few);
    }
});

test("a tap anywhere on a service card opens it, and going back keeps the chosen appliance", async ({ openPage }) => {
    for (const device of [PHONE, LAPTOP]) {
        const page = await openPage(device);
        await page.goto("/home");
        await page.locator("button[aria-pressed]", { hasText: "Refrigerator" }).click();
        const heading = page.locator("#services-heading");
        await expect(heading).toHaveText("Refrigerator services");

        // The link covers the card, so the photo is clicked by position, as a finger would.
        const photo = page.locator("#services .row-span-4 img").first();
        await photo.scrollIntoViewIfNeeded();
        const box = (await photo.boundingBox())!;
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await expect(page).toHaveURL(/\/services\/.+/);
        await expect(page.getByRole("heading", { level: 1 })).toContainText("Refrigerator Repair");

        await page.goBack();
        await expect(heading).toHaveText("Refrigerator services");
    }
});

test("a number typed on the home page shows its bookings on the tracking page", async ({ openPage }) => {
    const booking = await book();
    const page = await openPage(PHONE);
    await page.goto("/home");
    const box = page.getByRole("region", { name: "Track service or claim guarantee" });
    await box.getByLabel("Mobile number").fill("12345");
    await button(page, "Show").click();
    await expect(box.getByRole("alert")).toHaveText("Enter the 10 digit mobile number you booked with");
    await box.getByLabel("Mobile number").fill(booking.mobile);
    await button(page, "Show").click();
    // The number stays out of the address.
    await expect(page).toHaveURL(/\/track$/);
    const shown = page.getByRole("heading", { name: `Bookings for ${booking.mobile.slice(0, 5)} ${booking.mobile.slice(5)}` });
    await expect(shown).toBeFocused();
    const visit = page.getByRole("region", { name: "Coming up" }).getByRole("listitem");
    await expect(visit).toHaveCount(1);

    // The step line follows the booking, and a delay is said in words.
    for (const [status, says] of [
        ["NEW", "Booked, step 1 of 4"],
        ["ARRIVING", "On the way, step 3 of 4"],
        ["DELAYED", null],
    ] as const) {
        await db.booking.update({ where: { id: booking.id }, data: { status } });
        await button(page, "Change number").click();
        await expect(page.getByLabel("Mobile number")).toBeFocused();
        await expect(page.getByLabel("Mobile number")).toHaveValue(booking.mobile);
        await button(page, "Show").click();
        if (says) await expect(visit.getByRole("img", { name: says })).toBeVisible();
        else await expect(visit.getByText("Delayed", { exact: true })).toBeVisible();
    }
});

test("checkout stops a wrong number or date early, and leaves out a service we stopped selling", async ({ openPage }) => {
    const page = await openPage(PHONE);
    await page.goto("/home");
    await page.locator("#services").getByRole("button", { name: "Add", exact: true }).first().click();
    await expect(page.getByText("Added to cart")).toBeVisible();
    // Something added on an earlier visit and no longer sold.
    await page.evaluate(() => {
        const lines = JSON.parse(localStorage.getItem("pcc_cart")!);
        localStorage.setItem("pcc_cart", JSON.stringify([...lines, { serviceId: "no-longer-sold", qty: 1 }]));
    });
    await page.goto("/checkout");
    const mobile = newMobile();
    await page.getByLabel("Full name").fill("Asha Devi");
    await page.getByLabel("Mobile number").fill("12345");
    await page.getByRole("radio", { name: "Other date" }).check();
    await page.getByLabel("Date", { exact: true }).fill("2035-01-01");
    await page.getByLabel("District").selectOption({ index: 1 });
    await page.getByLabel("Town / village").fill("Izatnagar");
    await page.getByLabel("Pincode").fill("243001");
    await page.getByLabel("Street / nearby location").fill("Near station road");
    await button(page, "Review order").click();
    await expect(page.getByLabel("Mobile number")).toHaveAccessibleDescription("Enter a valid 10 digit mobile number");
    await expect(page.getByLabel("Date", { exact: true })).toHaveAccessibleDescription(/Choose a date within/);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);

    await page.getByLabel("Mobile number").fill(`+91 ${mobile}`);
    await page.getByLabel("Date", { exact: true }).fill(new Date(Date.now() + 3 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
    await button(page, "Review order").click();
    await button(page, "Confirm order").click();
    await expect(page.getByText("Order received")).toBeVisible();
    await expect(button(page, "Copy reference")).toBeVisible();
    expect(await db.booking.count({ where: { mobile } })).toBe(1);

    // The number just used is carried over, so the booking shows at once.
    await page.getByRole("link", { name: "Track order" }).click();
    await expect(page.getByRole("region", { name: "Coming up" }).getByRole("listitem")).toHaveCount(1);
});

test("a service with several prices opens on the lowest one", async ({ openPage }) => {
    const page = await openPage(PHONE);
    await page.goto("/home?appliance=refrigerator");
    await expect(page.locator("#services-heading")).toHaveText("Refrigerator services");
    const card = page.locator("#services .row-span-4").first();
    const from = (await card.getByText(/^₹/).textContent())!;
    await card.getByRole("link", { name: /^Details/ }).click();
    await expect(page.locator("button[aria-pressed=true]")).toContainText(from);
});

test("a full cart stops at the limit and says so", async ({ openPage }) => {
    const page = await openPage(PHONE);
    await page.goto("/home");
    const hrefs = await page
        .locator("#services")
        .getByRole("link", { name: /^Details/ })
        .evaluateAll((all) => all.map((a) => a.getAttribute("href")!.split("/").pop()!));
    const fill = (qtys: number[]) =>
        page.evaluate(([ids, q]) => localStorage.setItem("pcc_cart", JSON.stringify(q.map((qty, i) => ({ serviceId: ids[i + 1], qty })))), [
            hrefs,
            qtys,
        ] as const);

    await fill([5, 5]);
    await page.reload();
    await page.locator("#services").getByRole("button", { name: "Add", exact: true }).first().click();
    await expect(page.getByText("Your cart is full. An order can have at most 10 units.")).toBeVisible();

    // A cart saved earlier with too many units.
    await fill([5, 5, 2]);
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByText("Please remove 2 to continue.")).toBeVisible();
    await expect(button(page, "Continue")).toBeDisabled();
    await page
        .getByRole("button", { name: /^Decrease quantity/ })
        .last()
        .click();
    await page
        .getByRole("button", { name: /^Decrease quantity/ })
        .last()
        .click();
    await page.getByRole("link", { name: "Continue" }).click();
    await expect(page.getByText("Pay the technician in cash after the work is done.")).toBeVisible();
});

test("the places window shows every place and closes", async ({ openPage }) => {
    const page = await openPage(PHONE);
    await page.goto("/home");
    const opener = page.getByRole("button", { name: /Bareilly/ }).first();
    const places = page.getByRole("dialog", { name: "Where we serve" });
    await opener.click();
    await expect(places.getByText(/Pilibhit/)).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(places).toHaveCount(0);
    await expect(opener).toBeFocused();
    await opener.click();
    await page.getByRole("heading", { name: "What do you need help with?" }).click();
    await expect(places).toHaveCount(0);
});

test("day and time are picked with buttons, and the order keeps them", async ({ openPage }) => {
    const page = await openPage(PHONE);
    // Three in the afternoon in India: today's morning slots are gone.
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await page.clock.setFixedTime(new Date(`${day}T15:00:00+05:30`));
    await page.goto("/home");
    await page.locator("#services").getByRole("button", { name: "Add", exact: true }).first().click();
    await expect(page.getByText("Added to cart")).toBeVisible();
    await page.goto("/checkout");

    const times = page.getByRole("group", { name: "Time" }).getByRole("radio");
    await expect(times).toHaveCount(5);
    await expect(page.getByRole("radio", { name: "10:00 am" })).toBeChecked();
    await page.getByRole("radio", { name: /^Today/ }).check();
    await expect(times).toHaveCount(2);
    await expect(page.getByRole("radio", { name: "4:00 pm" })).toBeChecked();

    // The arrow keys move between days, and a day must be given for "Other date".
    await page.getByRole("radio", { name: /^Today/ }).press("ArrowRight");
    await expect(page.getByRole("radio", { name: /^Today/ })).not.toBeChecked();
    await expect(times).toHaveCount(5);
    await page.getByRole("radio", { name: "Other date" }).check();

    const mobile = newMobile();
    await page.getByLabel("Full name").fill("Ravi Kumar");
    await page.getByLabel("Mobile number").fill(mobile);
    await page.getByLabel("District").selectOption({ index: 1 });
    await page.getByLabel("Town / village").fill("Izatnagar");
    await page.getByLabel("Pincode").fill("243001");
    await page.getByLabel("Street / nearby location").fill("Near station road");
    await button(page, "Review order").click();
    await expect(page.getByLabel("Date", { exact: true })).toHaveAccessibleDescription(/Choose a date within/);

    const nextWeek = new Date(new Date(`${day}T12:00:00+05:30`).getTime() + 9 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await page.getByLabel("Date", { exact: true }).fill(nextWeek);
    await page.getByRole("radio", { name: "6:00 pm" }).check();
    await button(page, "Review order").click();
    await button(page, "Confirm order").click();
    await expect(page.getByText("Order received")).toBeVisible();
    const saved = await db.booking.findFirstOrThrow({ where: { mobile } });
    expect(saved.time).toBe("06:00 PM");
    expect(saved.date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })).toBe(nextWeek);
});
