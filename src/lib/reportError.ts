// Error monitoring for the browser. The library is large, so it is only downloaded when a Sentry account is set up,
// and never holds up the first view of a page.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export const loadSentry = () => (process.env.NEXT_PUBLIC_SENTRY_DSN ? import("@/lib/sentryBrowser") : null);

export function reportError(error: unknown): void {
    if (!dsn) {
        console.error(error);
        return;
    }
    void loadSentry()?.then((s) => s.captureException(error));
}
