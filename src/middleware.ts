import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Presence check only, to send visitors to the right login page. Every API route verifies the session itself.
function toLogin(request: NextRequest, login: string) {
    const url = new URL(login, request.url);
    const wanted = request.nextUrl.pathname;
    if (wanted !== "/admin" && wanted !== "/technician") url.searchParams.set("next", wanted);
    return NextResponse.redirect(url);
}

export function middleware(request: NextRequest) {
    const path = request.nextUrl.pathname;

    const adminToken = request.cookies.get("actechtoken")?.value;
    const technicianToken = request.cookies.get("techtoken")?.value;

    if (path === "/admin" && adminToken) {
        return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }

    if (path === "/") {
        return NextResponse.redirect(new URL("/home", request.url));
    }

    if (path === "/services") {
        return NextResponse.redirect(new URL("/home#services", request.url));
    }

    if (path.startsWith("/admin") && !adminToken) {
        return toLogin(request, "/login");
    }

    if (path.startsWith("/technician") && path !== "/technician/login" && !technicianToken) {
        return toLogin(request, "/technician/login");
    }

    return;
}

export const config = {
    matcher: ["/", "/services", "/admin", "/admin/:path*", "/technician", "/technician/:path*"],
};
