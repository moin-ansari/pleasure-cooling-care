import * as Sentry from "@sentry/nextjs";

Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 0.1,
    // Session replay is off: it can capture customer names, addresses and phone numbers typed into the booking form.
});

export const captureException = Sentry.captureException;
