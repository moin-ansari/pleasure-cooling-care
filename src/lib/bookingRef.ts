import { randomInt } from "node:crypto";

// No 0/O/1/I so the reference is easy to read aloud and type.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateBookingRef(): string {
    let code = "";
    for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    return `PCC-${code}`;
}

// Accepts what people really type: "pcc ab12cd", "AB12CD" or "PCC-AB12CD" all mean the same booking.
export function normalizeBookingRef(typed: string): string {
    const plain = typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
    return `PCC-${plain.length > 6 && plain.startsWith("PCC") ? plain.slice(3) : plain}`;
}

// One answer for every mismatch, so nobody can find out which references exist.
export const WRONG_REFERENCE = "That reference does not match this booking. Please check it, or call us.";
