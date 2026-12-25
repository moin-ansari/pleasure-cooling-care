import { NextRequest, NextResponse } from "next/server";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "@/lib/db";
import { ADMIN_COOKIE, passwordVersionOf } from "@/helpers/getDataFromToken";
import { clearRateLimit, isRateLimited } from "@/helpers/rateLimit";
import { getClientIp } from "@/helpers/clientIp";
import { serverError } from "@/helpers/respond";

const MAX_ATTEMPTS = 5;
const MAX_ATTEMPTS_PER_IP = 30;
const WINDOW_MS = 15 * 60 * 1000;

// Checked when the email is unknown, so a wrong email takes as long as a wrong password and cannot be told apart.
const DUMMY_HASH = bcryptjs.hashSync("no-such-admin", 10);

export async function POST(request: NextRequest) {
    try {
        const req = await request.json();

        const email = String(req.email ?? "")
            .trim()
            .toLowerCase();
        const password = String(req.password ?? "");

        const ip = getClientIp(request);
        const key = `login:${ip}:${email}`;

        // The second limit stops one place from trying many different emails.
        if ((await isRateLimited(key, MAX_ATTEMPTS, WINDOW_MS)) || (await isRateLimited(`login:ip:${ip}`, MAX_ATTEMPTS_PER_IP, WINDOW_MS))) {
            return NextResponse.json({ status: "failed", message: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
        }

        const existingUser = await db.adminUser.findUnique({ where: { email } });

        const validatePassword = await bcryptjs.compare(password, existingUser?.password ?? DUMMY_HASH);

        if (!existingUser || !validatePassword || !existingUser.isActive) {
            return NextResponse.json({ status: "failed", message: "Invalid email or password" });
        }

        await clearRateLimit(key);

        const tokenPayload = {
            id: existingUser.id,
            email: existingUser.email,
            pv: passwordVersionOf(existingUser.password),
        };

        const token = jwt.sign(tokenPayload, process.env.SECRET_TOKEN!, { expiresIn: "1d" });

        const res = NextResponse.json({
            message: "logged in success",
            status: "success",
        });

        res.cookies.set(ADMIN_COOKIE, token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24,
        });

        return res;
    } catch (error) {
        return serverError("admin login failed", error);
    }
}
