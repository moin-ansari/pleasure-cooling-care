import { NextRequest, NextResponse } from "next/server";
import { listAssignableTechnicians } from "@/lib/domain/adminBookings";
import { getAdminScope, unauthorizedResponse } from "@/helpers/requireAdmin";
import * as Sentry from "@sentry/nextjs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const scope = await getAdminScope(request);
        if (!scope) return unauthorizedResponse();

        const data = await listAssignableTechnicians(scope, (await params).id);
        if (!data) return NextResponse.json({ status: "error", message: "Booking not found" }, { status: 404 });

        return NextResponse.json({ status: "success", data });
    } catch (error: any) {
        console.error("assignable technicians failed", error);
        Sentry.captureException(error);
        return NextResponse.json({ status: "error", message: "Something went wrong" }, { status: 500 });
    }
}
