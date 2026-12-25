import { z } from "zod";

// Zod speeds itself up by building code while running. The site's security rules forbid that in the browser, so it is off.
z.config({ jitless: true });

export { z };
