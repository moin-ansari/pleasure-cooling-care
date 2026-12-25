// Runs first in the browser. Does nothing until NEXT_PUBLIC_SENTRY_DSN is set on the server, so the site works exactly
// the same in development and for anyone who has not set up a Sentry project.
import { loadSentry } from "@/lib/reportError";

void loadSentry();
