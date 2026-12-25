import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/helpers/getDataFromToken";

export async function POST() {
    const res = NextResponse.json({ message: "Logout Successfully", status: "success" });
    res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
    return res;
}
