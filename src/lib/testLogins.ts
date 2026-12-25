import { readFileSync } from "node:fs";

// While the app is being built, the login pages come with the test login already typed in. It is read from .env.logins.local,
// which is never committed. Only `npm run dev` does this: a real build drops the code below and always shows empty boxes.
export function testLogin(who: "OWNER" | "TECHNICIAN"): { email: string; secret: string } {
    if (process.env.NODE_ENV === "development") {
        try {
            const file = readFileSync(".env.logins.local", "utf8");
            const read = (name: string) =>
                file
                    .match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]
                    .trim()
                    .replace(/^(["'])(.*)\1$/, "$2") ?? "";
            return { email: read(`${who}_EMAIL`), secret: read(who === "OWNER" ? "OWNER_PASSWORD" : "TECHNICIAN_PIN") };
        } catch {
            // No such file on this computer.
        }
    }
    return { email: "", secret: "" };
}
