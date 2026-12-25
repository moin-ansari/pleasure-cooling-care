// The one way the admin and technician screens talk to the server.
// Every answer is either { status: "success", data, message } or { status: "error", code, message }.

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface Reply<T> {
  data: T;
  message: string;
}

// `status` is 0 when the server could not be reached at all.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// What to tell the person: the server's own words when it gave any, otherwise the screen's.
export const errorText = (error: unknown, fallback: string) => (error instanceof ApiError && error.message ? error.message : fallback);

// The login ran out, so send them to log in again and then back to this page.
async function sessionEnded() {
  const next = encodeURIComponent(window.location.pathname);
  if (window.location.pathname.startsWith("/technician")) {
    await fetch("/api/technician/logout", { method: "POST" }).catch(() => undefined);
    window.location.href = `/technician/login?next=${next}`;
  } else window.location.href = `/login?expired=1&next=${next}`;
}

export async function callApi<T>(
  method: Method,
  url: string,
  { body, city, signal }: { body?: object; city?: string | null; signal?: AbortSignal } = {},
): Promise<Reply<T>> {
  const headers: Record<string, string> = {};
  if (city && url.startsWith("/api/admin/")) headers["x-admin-city"] = city;
  // The browser writes the header for a file upload itself.
  const isUpload = body instanceof FormData;
  if (body && !isUpload) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(url, { method, headers, signal, body: isUpload ? body : body && JSON.stringify(body) });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("", 0);
  }
  if (res.status === 401) {
    await sessionEnded();
    throw new ApiError("Please log in again", 401);
  }
  const json = await res.json().catch(() => null);
  if (json?.status !== "success") throw new ApiError(json?.message ?? "", res.status, json?.code);
  return { data: json.data, message: json.message ?? "" };
}
