import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, callApi, errorText } from "./api";

const answer = (status: number, body: unknown) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const fetchMock = vi.fn<typeof fetch>();
const sent = () => fetchMock.mock.calls[0][1] as RequestInit & { headers: Record<string, string> };
const problem = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: ApiError) => ({ status: e.status, code: e.code, text: errorText(e, "Could not save") }),
  );

describe("callApi", () => {
  const location = { pathname: "/admin/bookings", href: "" };
  beforeEach(() => {
    Object.assign(location, { pathname: "/admin/bookings", href: "" });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", { location });
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("gives back the data and the message", async () => {
    fetchMock.mockResolvedValue(answer(200, { status: "success", data: { id: 1 }, message: "Saved" }));
    expect(await callApi("POST", "/api/admin/x", { body: { a: 1 } })).toEqual({ data: { id: 1 }, message: "Saved" });
    expect(sent().body).toBe('{"a":1}');
  });

  it("sends the chosen city to admin addresses only", async () => {
    fetchMock.mockImplementation(async () => answer(200, { status: "success", data: [] }));
    await callApi("GET", "/api/admin/x", { city: "c1" });
    expect(sent().headers).toEqual({ "x-admin-city": "c1" });
    fetchMock.mockClear();
    await callApi("GET", "/api/services", { city: "c1" });
    expect(sent().headers).toEqual({});
  });

  it("passes on what the server said, and has its own words when the server had none", async () => {
    fetchMock.mockResolvedValueOnce(answer(409, { status: "error", code: "technician_off", message: "Off that day" }));
    expect(await problem(callApi("POST", "/api/admin/x"))).toEqual({ status: 409, code: "technician_off", text: "Off that day" });
    fetchMock.mockResolvedValueOnce(answer(502, "<html>Bad gateway</html>"));
    expect(await problem(callApi("POST", "/api/admin/x"))).toEqual({ status: 502, code: undefined, text: "Could not save" });
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await problem(callApi("POST", "/api/admin/x"))).toEqual({ status: 0, code: undefined, text: "Could not save" });
  });

  it("sends people whose login ran out to their own login page", async () => {
    fetchMock.mockImplementation(async () => answer(401, { status: "error" }));
    await problem(callApi("GET", "/api/admin/x"));
    expect(location.href).toBe("/login?expired=1&next=%2Fadmin%2Fbookings");
    location.pathname = "/technician/earnings";
    await problem(callApi("GET", "/api/technician/x"));
    expect(location.href).toBe("/technician/login?next=%2Ftechnician%2Fearnings");
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe("/api/technician/logout");
  });
});
