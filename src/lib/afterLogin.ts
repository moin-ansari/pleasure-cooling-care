// The page somebody wanted before they had to log in, so they land there afterwards. Only places inside their own portal
// are accepted, so a made-up link can never send a person to another site through our login page.
export function afterLogin(wanted: string | string[] | null | undefined, portal: "/admin" | "/technician"): string {
    const ok = typeof wanted === "string" && new RegExp(`^${portal}/[\\w/-]+$`).test(wanted) && !wanted.includes("//") && wanted !== "/technician/login";
    return ok ? wanted : portal;
}
