import { randomInt } from "node:crypto";
import type { Page, Route } from "@playwright/test";
import { MANAGER, OWNER, anyService, arrivalAt, book, day, db, newMobile, owes, signIn, storeOwes, technicianByEmail } from "../flows/client";
import { LAPTOP, PHONE, RAVI, addCookies, expect, test } from "./fixtures";

// Every form in the admin and technician screens: what is typed is what is saved, and a mistake is shown at its own box.

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const alert = (page: Page, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text });
const unique = (name: string) => `${name} ${randomInt(1e9)}`;

const assign = async (id: string, technicianId: string) => {
    const owner = await signIn(OWNER);
    const r = await owner("POST", `/api/admin/bookings/${id}/assign`, { technicianId, arrivalAt: arrivalAt(), acknowledgeOff: true });
    expect(r.code, JSON.stringify(r.json)).toBe(200);
};
const newService = () =>
    db.service.create({
        data: {
            applianceCategory: "AC",
            applianceSubType: "Split",
            serviceType: unique("Form"),
            price: 200,
            warrantyDurationDays: 0,
            desc: ["Visit"],
            image: "",
            isActive: false,
        },
    });

// A page arrives in pieces that the browser then moves into place. For up to 0.3 s a hidden copy can still be there.
const open = async (page: Page, path: string) => {
    await page.goto(path);
    await expect(page.locator('[hidden][id^="S:"]')).toHaveCount(0);
};

let page: Page;
test.beforeEach(async ({ openPage, cookies }) => {
    page = await openPage(LAPTOP, /Failed to load resource|ERR_/);
    await addCookies(page, cookies);
});
test.afterAll(() => db.$disconnect());

test("booking: price, details, note, assign and cancel", async () => {
    const booking = await book();
    const now = () => db.booking.findUniqueOrThrow({ where: { id: booking.id } });
    await open(page, `/admin/bookings/${booking.id}`);

    await button(page, "Change price").click();
    await page.locator("#price-input").fill("");
    await button(page, "Save price").click();
    await expect(alert(page, "Enter a price")).toBeVisible();
    await expect(page.locator("#price-input")).toBeFocused();
    await page.locator("#price-input").fill("777");
    await button(page, "Discount given").click();
    await button(page, "Save price").click();
    await expect(page.getByText("₹777").first()).toBeVisible();
    expect((await now()).price).toBe(777);

    await button(page, "Edit").click();
    await page.locator("#edit-pincode").fill("12");
    await button(page, "Save").click();
    await expect(alert(page, "Pincode has 6 digits")).toBeVisible();
    await page.locator("#edit-pincode").fill("243122");
    await page.locator("#edit-customerName").fill("Corrected Name");
    await page.locator("#edit-date").fill(day(3));
    await page.locator("#edit-time").selectOption("04:00 PM");
    await button(page, "Save").click();
    await expect(page.getByText("Corrected Name")).toBeVisible();
    expect(await now()).toMatchObject({ customerName: "Corrected Name", pincode: "243122", time: "04:00 PM" });

    await page.locator("#note-input").fill("Call before going");
    await page.locator("#note-input").press("Enter");
    await expect(page.locator("#note-input")).toHaveValue("");
    await expect(page.getByText("Call before going")).toBeVisible();

    await button(page, "Confirm and assign technician").click();
    await button(page, "Confirm and assign").click();
    await expect(alert(page, "Choose a technician")).toBeVisible();
    await page.locator("label", { hasText: "Amit Sharma" }).click();
    await button(page, "Confirm and assign").click();
    await expect(button(page, "Reassign or change arrival time")).toBeVisible();
    expect((await now()).status).toBe("CONFIRMED");

    await button(page, "Cancel this booking").click();
    await button(page, "Cancel booking").click();
    await expect(alert(page, "Tell us why the booking is cancelled")).toBeVisible();
    await button(page, "Duplicate booking").click();
    await button(page, "Cancel booking").click();
    await expect(page.getByText("Cancelled: Duplicate booking")).toBeVisible();
    // Nothing is left covering the page.
    await page.getByRole("link", { name: "Bookings" }).first().click();
    await expect(page).toHaveURL(/\/admin\/bookings$/);
});

test("booking: a technician who is off needs a second yes", async () => {
    const booking = await book();
    const sanjay = await technicianByEmail("sanjay@example.com");
    await db.technicianUnavailability.upsert({
        where: { technicianId_date: { technicianId: sanjay.id, date: new Date(`${day(1)}T00:00:00Z`) } },
        update: {},
        create: { technicianId: sanjay.id, date: new Date(`${day(1)}T00:00:00Z`) },
    });
    await open(page, `/admin/bookings/${booking.id}`);
    await button(page, "Confirm and assign technician").click();
    await page.locator("label", { hasText: "Sanjay Verma" }).click();
    const asked: string[] = [];
    page.on("dialog", (d) => (asked.push(d.message()), d.accept()));
    await button(page, "Confirm and assign").click();
    await expect(button(page, "Reassign or change arrival time")).toBeVisible();
    expect(asked).toHaveLength(1);
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).technicianId).toBe(sanjay.id);
});

test("booking: taken over the phone", async () => {
    const mobile = newMobile();
    await open(page, "/admin/bookings/new");
    await button(page, "Create booking").click();
    await expect(alert(page, "Enter your name")).toBeVisible();
    await expect(alert(page, "Enter a valid 10 digit mobile number")).toBeVisible();
    await page.locator("#nb-name").fill("Phone Customer");
    await page.locator("#nb-mobile").fill(`+91 ${mobile}`);
    await page.locator("#nb-cat").selectOption({ label: "Geyser" });
    await expect(page.locator("#nb-service")).toHaveValue(/.+/);
    const chosen = await page.locator("#nb-service").inputValue();
    await page.locator("#nb-area").selectOption({ label: "Pilibhit" });
    await page.locator("#nb-town").fill("Civil Lines");
    await page.locator("#nb-pin").fill("262001");
    await page.locator("#nb-street").fill("9 Phone Road");
    await page.locator("#nb-date").fill(day(2));
    await page.locator("#nb-time").selectOption("02:00 PM");
    await button(page, "Create booking").dblclick();
    await page.waitForURL(/\/admin\/bookings\/(?!new)/);
    const made = await db.booking.findMany({ where: { mobile }, include: { serviceArea: true } });
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ serviceId: chosen, customerName: "Phone Customer", time: "02:00 PM", serviceArea: { district: "Pilibhit" } });
});

test("services: add, edit, quick price and price for many", async () => {
    const name = unique("Tune");
    const find = () => db.service.findMany({ where: { serviceType: { startsWith: name } }, orderBy: { applianceSubType: "asc" } });
    await open(page, "/admin/services/new");
    await button(page, "Create service").click();
    await expect(alert(page, "Enter a service name")).toBeVisible();
    await expect(alert(page, "Enter a price")).toBeVisible();
    await page.locator("#appliance").selectOption({ label: "Refrigerator" });
    const types = page.getByRole("group", { name: "Types" }).getByRole("button");
    if ((await types.nth(1).getAttribute("aria-pressed")) === "false") await types.nth(1).click();
    await page.locator("#name").fill(name);
    await page.locator("#price").fill("500");
    await page.locator("#minutes").fill("90");
    await button(page, "15 days").click();
    await page.locator("#bullet-0").fill("First point");
    await button(page, "Add a point").click();
    await button(page, "Add a point").click();
    await page.locator("#bullet-2").fill("Third box");
    await page.getByRole("switch", { name: "Show on the website" }).click();
    await button(page, "Create 2 services").click();
    await page.waitForURL("**/admin/services");
    let rows = await find();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
        applianceCategory: "REFRIGERATOR",
        price: 500,
        warrantyDurationDays: 15,
        durationMinutes: 90,
        desc: ["First point", "Third box"],
        isActive: false,
    });

    await page.locator("#service-search").fill(name);
    await page
        .getByRole("button", { name: /^Change price of/ })
        .first()
        .click();
    await page.locator("#q-price").fill("550");
    await page.locator("#q-days").fill("");
    await button(page, "Save").click();
    await expect(alert(page, "Enter days (0 for none)")).toBeVisible();
    await page.locator("#q-days").fill("30");
    await button(page, "Save").click();
    await expect(page.getByText("30-day guarantee")).toBeVisible();

    await button(page, "Select").click();
    await button(page, /^All 2$/).click();
    await button(page, "Change price").click();
    await page.locator("#b-value").fill("10");
    await expect(page.getByText("₹605")).toBeVisible();
    await button(page, "Add or subtract ₹").click();
    await expect(page.locator("#b-value")).toHaveValue("");
    await page.locator("#b-value").fill("-50");
    await button(page, "Apply").click();
    await expect(page.getByText("0 selected")).toHaveCount(0);
    await expect.poll(async () => (await find()).map((s) => s.price).sort()).toEqual([450, 500]);

    rows = await find();
    await open(page, `/admin/services/${rows[0].id}`);
    await page.locator("#name").fill(`${name} plus`);
    await page.getByRole("button", { name: "Remove point 1" }).click();
    await button(page, "Save changes").click();
    await page.waitForURL("**/admin/services");
    expect(await db.service.findUniqueOrThrow({ where: { id: rows[0].id } })).toMatchObject({ serviceType: `${name} plus`, desc: ["Third box"] });

    page.on("dialog", (d) => d.accept());
    await open(page, `/admin/services/${rows[0].id}`);
    await button(page, "Delete").click();
    await page.waitForURL("**/admin/services");
    expect(await find()).toHaveLength(1);
});

test("technicians: add with a PIN, then edit", async () => {
    const name = unique("Worker");
    const phone = newMobile();
    const email = `w${phone}@example.com`;
    await open(page, "/admin/technicians/new");
    await button(page, "Save").click();
    await expect(alert(page, "Enter the full name")).toBeVisible();
    await expect(alert(page, "PIN must be 6 to 10 digits")).toBeVisible();
    await page.locator("#t-name").fill(name);
    await page.locator("#t-phone").fill(phone);
    await page.locator("#t-email").fill(email.toUpperCase());
    await page.locator("#t-ifsc").fill("wrong");
    await button(page, "Generate").click();
    await expect(page.locator("#t-pin")).toHaveValue(/^\d{6}$/);
    await page.getByLabel("Geyser").check();
    await page.locator("#t-store").selectOption({ label: "Pilibhit Store" });
    await page.getByLabel("Pilibhit", { exact: true }).check();
    await button(page, "Save").click();
    await expect(alert(page, /IFSC looks wrong/)).toBeVisible();
    await page.locator("#t-ifsc").fill("sbin0001234");
    await button(page, "Save").click();
    await expect(page.getByText(`Login details for ${name}`)).toBeVisible();
    await button(page, "Done").click();
    await page.waitForURL(/\/admin\/technicians\/(?!new)[^/]+$/);
    const made = await db.technician.findUniqueOrThrow({ where: { workEmail: email }, include: { serviceAreas: true, store: true } });
    expect(made).toMatchObject({ name, ifsc: "SBIN0001234", specializations: ["GEYSER"], store: { name: "Pilibhit Store" }, age: null });
    expect(made.serviceAreas.map((a) => a.district)).toEqual(["Pilibhit"]);

    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page.locator("#t-name")).toHaveValue(name);
    await page.locator("#t-age").fill("17");
    await button(page, "Save").click();
    await expect(alert(page, "age must be at least 18")).toBeVisible();
    await page.locator("#t-age").fill("30");
    await page.locator("#t-gender").selectOption("FEMALE");
    await page.getByLabel(/^Active/).uncheck();
    await button(page, "Save").click();
    await page.waitForURL(`**/admin/technicians/${made.id}`);
    const after = await db.technician.findUniqueOrThrow({ where: { id: made.id } });
    expect(after).toMatchObject({ age: 30, gender: "FEMALE", isActive: false, ifsc: "SBIN0001234", pinHash: made.pinHash });
});

test("stores and co-admins: add and edit", async () => {
    const name = unique("Shop");
    const email = `c${newMobile()}@example.com`;
    await open(page, "/admin/stores");
    await button(page, "Add").first().click();
    await page.locator("#s-name").fill(name);
    await page.locator("#s-rate").fill("15.5");
    await page.locator("#s-owner").fill("20");
    await button(page, "Save").click();
    await expect(alert(page, "Your share cannot be more than what the technician pays")).toBeVisible();
    await page.locator("#s-owner").fill("5");
    await page.locator("#s-flat").fill("");
    await button(page, "Save").click();
    const card = page.locator("li", { hasText: name }).first();
    await expect(card).toBeVisible();
    const store = await db.store.findUniqueOrThrow({ where: { name } });
    expect([Number(store.technicianRatePercent), Number(store.ownerRatePercent), Number(store.flatAmount), store.isActive]).toEqual([15.5, 5, 0, true]);

    await button(page, "Edit").and(card.getByRole("button")).first().click();
    await expect(page.locator("#s-name")).toHaveValue(name);
    await page.locator("#s-phone").fill("123");
    await button(page, "Save").click();
    await expect(alert(page, "Enter a valid 10 digit mobile number")).toBeVisible();
    await page.locator("#s-phone").fill("9876500000");
    await button(page, "Save").click();
    await expect(card.getByText("Alerts to 9876500000")).toBeVisible();

    await card.getByRole("button", { name: "Add", exact: true }).click();
    await page.locator("#a-name").fill("New Manager");
    await page.locator("#a-email").fill(email);
    await page.locator("#a-pass").fill("short");
    await button(page, "Save").click();
    await expect(alert(page, "Password must be at least 8 characters")).toBeVisible();
    await page.locator("#a-pass").fill("long-enough-1");
    await button(page, "Save").click();
    await expect(card.getByText(email)).toBeVisible();
    await signIn({ email, password: "long-enough-1" });

    await card.locator("li", { hasText: email }).getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#a-email")).toHaveValue(email);
    await page.getByLabel(/^Account is active/).uncheck();
    await button(page, "Save").click();
    await expect(card.locator("li", { hasText: email }).getByText("Off")).toBeVisible();
    expect((await db.adminUser.findUniqueOrThrow({ where: { email } })).isActive).toBe(false);
});

test("the owner's own store: one percentage, all of it the owner's", async () => {
    await open(page, "/admin/stores");
    const main = await db.store.findFirstOrThrow({ where: { isMain: true } });
    await page.locator("li", { hasText: main.name }).first().getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#s-owner")).toHaveCount(0);
    // Only looked at, not saved: other tests work out money with the real percentage.
    await page.route("**/api/admin/stores/**", (route) => route.fulfill({ json: { status: "success", message: "Store saved", data: {} } }));
    await page.locator("#s-rate").fill("12");
    const sent = page.waitForRequest((r) => r.method() === "PUT");
    await button(page, "Save").click();
    expect((await sent).postDataJSON()).toMatchObject({ technicianRatePercent: 12, ownerRatePercent: 12 });
});

test("money: expenses, a technician's balance and a store's balance", async () => {
    const note = unique("Receipt");
    await open(page, "/admin/finance/expenses");
    await button(page, "Add").click();
    await expect(alert(page, "Enter a category")).toBeVisible();
    await expect(alert(page, "Enter the amount")).toBeVisible();
    await page.locator("#type").selectOption("AD_SPEND");
    await page.locator("#category").fill("Google Ads");
    await page.locator("#exp-amount").fill("120.50");
    await page.locator("#exp-note").fill(note);
    await button(page, "Add").click();
    const row = page.locator("li", { hasText: note });
    await expect(row).toBeVisible();
    await expect(page.locator("#exp-amount")).toHaveValue("");
    await expect(page.locator("#category")).toHaveValue("Google Ads");
    await expect(page.locator("#type")).toHaveValue("AD_SPEND");
    expect(Number((await db.expense.findFirstOrThrow({ where: { note } })).amount)).toBe(120.5);
    page.on("dialog", (d) => d.accept());
    await row.getByRole("button", { name: /^Delete/ }).click();
    await expect(row).toHaveCount(0);

    const amit = await technicianByEmail("amit@example.com");
    const before = await owes(amit.id);
    await open(page, `/admin/finance/technicians/${amit.id}`);
    await page.locator("#kind").selectOption("ADJUSTMENT");
    await page.locator("#amount").fill("40.25");
    await button(page, "Record").click();
    await expect(alert(page, "Tell us why you are adjusting the balance")).toBeVisible();
    await page.locator("#direction").selectOption("subtract");
    await page.locator("#note").fill(note);
    await button(page, "Record").click();
    await expect(page.locator("li", { hasText: note })).toBeVisible();
    await expect(page.locator("#amount")).toHaveValue("");
    await expect(page.locator("#kind")).toHaveValue("ADJUSTMENT");
    expect(await owes(amit.id)).toBeCloseTo(before - 40.25);

    const store = await db.store.findUniqueOrThrow({ where: { name: "Pilibhit Store" } });
    const owed = await storeOwes(store.id);
    await open(page, `/admin/stores/${store.id}`);
    await page.locator("#amount").fill("10");
    await page.locator("#note").fill(note);
    await button(page, "Record").click();
    await expect(page.locator("li", { hasText: note })).toBeVisible();
    expect(await storeOwes(store.id)).toBeCloseTo(owed - 10);
});

test("money: correcting the amounts of a finished job", async () => {
    const booking = await db.booking.findFirstOrThrow({ where: { status: "COMPLETED", technician: { workEmail: "sanjay@example.com" } } });
    await open(page, `/admin/bookings/${booking.id}`);
    await button(page, "Correct amounts").click();
    await page.locator("#fix-labor").fill("610");
    await page.locator("#fix-collected").fill("610");
    await page.locator("#fix-parts").fill("");
    await button(page, "Save corrections").click();
    await expect(alert(page, "Enter the parts amount")).toBeVisible();
    await expect(alert(page, "Tell us why the amounts are being corrected")).toBeVisible();
    await page.locator("#fix-parts").fill("0");
    await page.locator("#fix-note").fill("Typed wrong");
    await button(page, "Save corrections").click();
    await expect(button(page, "Correct amounts")).toBeVisible();
    expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ laborAmount: 610, partsAmount: 0, amountCollected: 610 });
});

test("settings: each section saves on its own", async () => {
    await open(page, "/admin/settings");
    await page.locator("#alert-phone").fill("55");
    await button(page, "Save").nth(0).click();
    await expect(alert(page, "Enter a valid 10 digit mobile number")).toBeVisible();
    await page.locator("#alert-phone").fill(" ");
    await button(page, "Save").nth(0).click();
    await expect(
        page
            .getByRole("status")
            .filter({ hasText: /saved|off|updated/i })
            .first(),
    ).toBeVisible();

    const silver = await page.locator("#silver-jobs").inputValue();
    await page.locator("#silver-jobs").fill("9999");
    await button(page, "Save").nth(2).click();
    await expect(alert(page, "Each rank must need more jobs than the one below it")).toBeVisible();
    await page.locator("#silver-jobs").fill(silver);
    const saved = page.waitForResponse((r) => r.url().endsWith("/api/admin/settings") && r.request().method() === "PUT");
    await button(page, "Save").nth(2).click();
    expect((await saved).status()).toBe(200);
    await page.locator("#cutoff").selectOption(await page.locator("#cutoff").inputValue());
    const cutoff = page.waitForResponse((r) => r.request().method() === "PUT");
    await button(page, "Save").nth(1).click();
    expect((await cutoff).status()).toBe(200);
});

test("cities: add, close and delete", async () => {
    const district = `Town ${"abcdefghij"[randomInt(10)]}${Date.now()
        .toString(36)
        .replace(/\d/g, (d) => "klmnopqrst"[+d])}`;
    await open(page, "/admin/service-areas");
    await page.locator("#area-district").fill(district);
    await button(page, "Add city").click();
    const card = page.locator("li", { hasText: district });
    await expect(card.getByText("Open for bookings")).toBeVisible();
    await expect(page.locator("#area-district")).toHaveValue("");
    const made = await db.serviceArea.findFirstOrThrow({ where: { district }, include: { store: true } });
    expect(made.store.isMain).toBe(true);
    page.on("dialog", (d) => d.accept());
    await card.getByRole("button", { name: "Close" }).click();
    await expect(card.getByText("Closed")).toBeVisible();
    await card.getByRole("button", { name: "Delete" }).click();
    await expect(card).toHaveCount(0);
});

test("customers: block a number and let it book again", async () => {
    const { mobile } = await book();
    page.on("dialog", (d) => d.accept());
    await open(page, `/admin/customers/${mobile}`);
    await button(page, "Block").click();
    await expect(button(page, "Block this number")).toBeDisabled();
    await page.locator("#block-reason").fill("Fake bookings");
    await button(page, "Block this number").click();
    await expect(page.getByText("This number is blocked and cannot book")).toBeVisible();
    expect((await db.blockedPhone.findUniqueOrThrow({ where: { mobile } })).reason).toBe("Fake bookings");
    await open(page, "/admin/customers");
    await button(page, /^Blocked numbers/).click();
    await page.locator("li", { hasText: mobile }).getByRole("button", { name: "Unblock" }).click();
    await expect(page.locator("li", { hasText: mobile })).toHaveCount(0);
    expect(await db.blockedPhone.findUnique({ where: { mobile } })).toBeNull();
});

test("guarantee claims: decline one, approve one", async () => {
    const jobs = await db.booking.findMany({
        where: { status: "COMPLETED", technician: { isActive: true }, claimsAgainst: { none: {} }, warrantyExpiresAt: { gt: new Date() } },
        orderBy: { createdAt: "asc" },
        take: 2,
    });
    const claims = await Promise.all(
        jobs.map((b) => db.warrantyClaim.create({ data: { originalBookingId: b.id, issueDescription: unique("Same problem again") } })),
    );
    await open(page, "/admin/warranty");
    const card = (i: number) => page.locator("li", { hasText: claims[i].issueDescription });
    await card(0).getByRole("button", { name: "Decline", exact: true }).click();
    await expect(card(0).getByRole("button", { name: "Decline claim" })).toBeDisabled();
    await card(0).getByRole("button", { name: "Already fixed" }).click();
    await card(0).getByRole("button", { name: "Decline claim" }).click();
    await expect(card(0)).toHaveCount(0);
    expect(await db.warrantyClaim.findUniqueOrThrow({ where: { id: claims[0].id } })).toMatchObject({ status: "REJECTED", rejectReason: "Already fixed" });

    await card(1).getByRole("button", { name: "Approve", exact: true }).click();
    await card(1).getByLabel("When will the technician visit?").fill(arrivalAt(4));
    await card(1).getByRole("button", { name: "Approve and book free re-service" }).click();
    await expect(card(1)).toHaveCount(0);
    expect((await db.warrantyClaim.findUniqueOrThrow({ where: { id: claims[1].id } })).status).toBe("APPROVED");
});

test("technician: delay a job, finish it, hand another back", async ({ openPage, cookies }) => {
    const phone = await openPage(PHONE);
    await addCookies(phone, cookies);
    const ravi = await technicianByEmail(RAVI.email);
    const [first, second] = [await book(), await book()];
    await assign(first.id, ravi.id);
    await assign(second.id, ravi.id);
    const now = () => db.booking.findUniqueOrThrow({ where: { id: first.id } });

    await open(phone, `/technician/jobs/${first.id}`);
    await button(phone, "I'm on my way").click();
    await button(phone, "45 min").click();
    await button(phone, "Confirm").click();
    await button(phone, "Job is taking longer").click();
    await button(phone, "Save").click();
    await expect(alert(phone, "Tell us why the job is delayed")).toBeVisible();
    await phone.locator("#delay-reason").fill("Waiting for a part");
    await button(phone, "Save").click();
    // On a slow connection, the answer to "Resume work" comes after the next form is already open. It must stay open.
    await phone.route("**/status", async (route) => (await new Promise((r) => setTimeout(r, 1000)), route.continue()), { times: 1 });
    const resumed = phone.waitForResponse("**/status");
    await button(phone, "Resume work").click();
    await button(phone, "Complete job").click();
    await phone.locator("#c-labor").fill("300");
    await resumed;
    await expect(phone.getByText("Work started")).toBeVisible();
    await phone.locator("#c-collected").fill("350");
    await phone.locator("#c-parts").fill("75");
    // The technician typed the cash, so it is left alone.
    await expect(phone.locator("#c-collected")).toHaveValue("350");
    await phone.locator("#c-collected").fill("");
    await button(phone, "Complete").click();
    await expect(alert(phone, "Enter the amount collected")).toBeVisible();
    await phone.locator("#c-collected").fill("375");
    await button(phone, "Complete").click();
    await expect(phone.getByText("₹375")).toBeVisible();
    expect(await now()).toMatchObject({ status: "COMPLETED", laborAmount: 300, partsAmount: 75, amountCollected: 375 });

    await open(phone, `/technician/jobs/${second.id}`);
    await button(phone, "I can't attend this job").click();
    await phone.locator("#hand-reason").fill("Vehicle broke down");
    await button(phone, "Tell the office").click();
    await expect(phone.getByText("You told the office you cannot attend")).toBeVisible();

    await open(phone, "/technician");
    await button(phone, /^My availability/).click();
    const last = phone.getByRole("group", { name: "Days" }).getByRole("button").last();
    await last.click();
    await expect(phone.getByText(/^Off:/)).toBeVisible();
    await last.click();
    await expect(phone.getByText("Working every day")).toBeVisible();
});

// ---------- what is remembered between screens ----------

test("going back to a list shows it at once, then checks for anything new", async () => {
    await open(page, "/admin/customers");
    const first = page.locator(".admin-main li a").first();
    await first.click();
    await expect(page.getByText("Guarantee claims").last()).toBeVisible();
    const newcomer = await book();
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route("**/api/admin/customers?*", async (route) => (await held, route.continue()));
    await page.locator(".admin-main").getByRole("link", { name: "Customers" }).click();
    // The server has not answered yet, and the list is already there.
    await expect(first).toBeVisible();
    await expect(page.getByText(newcomer.mobile)).toHaveCount(0);
    release();
    await expect(page.getByText(newcomer.mobile)).toBeVisible();
});

test("a change on one screen shows on the others", async () => {
    const booking = await book();
    const badge = page.locator("aside").getByRole("link", { name: /^Bookings/ });
    const heading = page.getByText(/^\d+ new$/);
    await open(page, "/admin/bookings");
    const before = parseInt(await heading.innerText());
    await page.locator("#booking-search").fill(booking.mobile);
    await page.locator("tr", { hasText: booking.mobile }).click();
    await button(page, "Cancel this booking").click();
    await button(page, "Duplicate booking").click();
    const counts = page.waitForResponse("**/api/admin/badges");
    await button(page, "Cancel booking").click();
    expect((await counts).ok()).toBe(true);
    await badge.click();
    await page.locator("#booking-search").fill(booking.mobile);
    await expect(page.getByText("No bookings match your search")).toBeVisible();
    expect(before).toBeGreaterThan(0);
});

test("an edit form never starts from an old copy", async () => {
    const service = await newService();
    await open(page, `/admin/services/${service.id}`);
    await expect(page.locator("#price")).toHaveValue("200");
    await page.getByRole("button", { name: "Services", exact: true }).click();
    await expect(page.locator("#service-search")).toBeVisible();
    // Someone else changes the price meanwhile.
    await db.service.update({ where: { id: service.id }, data: { price: 999 } });
    await page.locator("#service-search").fill(service.serviceType);
    await page.getByRole("link", { name: new RegExp(`^Edit ${service.serviceType}`) }).click();
    await expect(page.locator("#price")).toHaveValue("999");
    await page.locator("#days").fill("7");
    await button(page, "Save changes").click();
    await page.waitForURL("**/admin/services");
    expect(await db.service.findUniqueOrThrow({ where: { id: service.id } })).toMatchObject({ price: 999, warrantyDurationDays: 7 });
});

test("what is being typed survives a fresh copy arriving", async () => {
    const service = await newService();
    await open(page, `/admin/services/${service.id}`);
    await page.locator("#price").fill("321");
    const again = page.waitForResponse(`**/api/services/${service.id}`);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
    await again;
    await expect(page.locator("#price")).toHaveValue("321");
});

test("picking a city changes every screen without opening the app again", async () => {
    const far = await book("Pilibhit");
    await open(page, "/admin/dashboard");
    await page.evaluate(() => ((window as unknown as { same: boolean }).same = true));
    await page.getByLabel("Show bookings, technicians and money for").selectOption({ label: "Bareilly" });
    await expect(page.getByText("Showing Bareilly only")).toBeVisible();
    await page
        .locator("aside")
        .getByRole("link", { name: /^Bookings/ })
        .click();
    await page.locator("#booking-search").fill(far.mobile);
    await expect(page.getByText("No bookings match your search")).toBeVisible();
    await button(page, "Show all").click();
    await page.locator("#booking-search").fill(far.mobile);
    await expect(page.locator("tr", { hasText: far.mobile })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { same: boolean }).same)).toBe(true);
});

test("a remembered city is used from the first request", async () => {
    const city = await db.serviceArea.findFirstOrThrow({ where: { district: "Pilibhit" } });
    await page.addInitScript((id) => localStorage.setItem("pcc-admin-city", id), city.id);
    const asked: (string | undefined)[] = [];
    page.on("request", (r) => r.url().includes("/api/admin/dashboard") && asked.push(r.headers()["x-admin-city"]));
    await open(page, "/admin/dashboard");
    await expect(page.getByText("Showing Pilibhit only")).toBeVisible();
    expect(asked).toEqual([city.id]);
});

test("a save with no connection fails at once and is never sent later", async () => {
    const service = await newService();
    await open(page, `/admin/services/${service.id}`);
    await page.locator("#price").fill("444");
    // The browser loads other screens ahead of time. Let that finish, so only the save meets the lost connection.
    await page.waitForLoadState("networkidle");
    await page.context().setOffline(true);
    await button(page, "Save changes").click();
    await expect(page.getByText("Could not save. Please try again.")).toBeVisible();
    await expect(page.locator("#price")).toHaveValue("444");
    await page.context().setOffline(false);
    await page.waitForTimeout(1500);
    expect((await db.service.findUniqueOrThrow({ where: { id: service.id } })).price).toBe(200);
    await button(page, "Save changes").click();
    await page.waitForURL("**/admin/services");
    expect((await db.service.findUniqueOrThrow({ where: { id: service.id } })).price).toBe(444);
});

for (const [path, api] of [
    ["/admin/dashboard", "**/api/admin/dashboard"],
    ["/admin/customers", "**/api/admin/customers?*"],
    ["/admin/services/:id", "**/api/services/*"],
    ["/technician", "**/api/technician/jobs"],
    ["/technician/earnings", "**/api/technician/earnings?*"],
    ["/technician/profile", "**/api/technician/me"],
]) {
    test(`${path} offers another try when it could not load`, async () => {
        const broken = (route: Route) => route.fulfill({ status: 500, json: { status: "error", message: "" } });
        await page.route(api, broken);
        await open(page, path.replace(":id", (await anyService()).id));
        await expect(page.getByText("This could not be loaded")).toBeVisible();
        // Still broken: it goes back to loading, then says so again.
        await button(page, "Try again").click();
        await expect(page.getByText("This could not be loaded")).toHaveCount(0);
        await expect(page.getByText("This could not be loaded")).toBeVisible();
        await page.unroute(api, broken);
        await button(page, "Try again").click();
        await expect(page.getByText("This could not be loaded")).toHaveCount(0);
        await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
        await expect(page.getByText(/^Loading/)).toHaveCount(0);
    });
}

test("the login pages of a real build start empty", async () => {
    for (const path of ["/login", "/technician/login"]) {
        await page.context().clearCookies();
        await open(page, path);
        for (const box of await page.locator("main input").all()) await expect(box).toHaveValue("");
    }
});

test("a login that ran out leads back to the login page", async () => {
    await open(page, "/admin/dashboard");
    await expect(page.getByLabel("Show bookings, technicians and money for")).toBeVisible();
    await page.context().clearCookies();
    await page
        .locator("aside")
        .getByRole("link", { name: /^Reviews/ })
        .click();
    await page.waitForURL(/\/login/);
});

test("a co-admin sees only what is theirs", async ({ openPage }) => {
    const manager = await openPage(LAPTOP);
    const { cookie } = await signIn(MANAGER);
    await addCookies(manager, { owner: cookie, technician: cookie });
    await open(manager, "/admin/settings");
    await expect(manager.getByText("Rules set by the owner")).toBeVisible();
    await expect(manager.locator("#cutoff")).toHaveCount(0);
    await open(manager, "/admin/services");
    await expect(manager.getByText(/shown to customers/)).toBeVisible();
    await expect(button(manager, "Select")).toHaveCount(0);
});
