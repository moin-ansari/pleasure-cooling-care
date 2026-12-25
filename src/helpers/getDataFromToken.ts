import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";

export const ADMIN_COOKIE = "actechtoken";

// Part of the login. It changes with the password, so a new password ends every login made with the old one.
export const passwordVersionOf = (passwordHash: string) => passwordHash.slice(-10);

export const getDataFromToken = (request: NextRequest) => {
    try {
        const token = request.cookies.get(ADMIN_COOKIE)?.value || "";

        const decodedToken: any = jwt.verify(token, process.env.SECRET_TOKEN!);

        // Admin tokens carry no role. A technician's token must never open admin routes.
        if (decodedToken.role) throw new Error("Not an admin token");

        return { id: decodedToken.id as string, passwordVersion: decodedToken.pv as string | undefined };
    } catch (error: any) {
        throw new Error(error.message);
    }
};
