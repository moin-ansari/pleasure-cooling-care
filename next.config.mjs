import { withSentryConfig } from "@sentry/nextjs/config";

const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

// Service images uploaded to Supabase Storage are served from the project's own address.
const supabaseHost = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;

const sentryHost = process.env.NEXT_PUBLIC_SENTRY_DSN ? `https://${new URL(process.env.NEXT_PUBLIC_SENTRY_DSN).host}` : "";
const isDev = process.env.NODE_ENV !== "production";

// What a page may load, and from where. Next.js puts small inline scripts in every page, so inline is allowed;
// scripts from any other address are not. The Cloudflare address is the bot check on the booking form.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${supabaseHost ? ` https://${supabaseHost}` : ""}`,
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws:" : ""}${sentryHost ? ` ${sentryHost}` : ""} https://challenges.cloudflare.com`,
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The booking form may ask for the customer's location. Camera and microphone are never used.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : [],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/admin/:path*", headers: noindex },
      { source: "/technician/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
      { source: "/login", headers: noindex },

      { source: "/track", headers: noindex },
      { source: "/cart", headers: noindex },
      { source: "/checkout", headers: noindex },
    ];
  },
};

// Uploads source maps to Sentry so stack traces show real file names and line numbers, but only when the
// three SENTRY_* build variables are set. Without them this just returns nextConfig unchanged, silently.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  disableLogger: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  telemetry: false,
});
