/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Standalone output is only needed for the Docker image (small self-contained
  // server). Enabling it globally makes `next start` warn locally, so we gate it
  // behind DOCKER_BUILD=1 (set by the Dockerfile). Local builds use the normal
  // output where `npm run start` works with no warnings.
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" } : {}),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
    // Serve modern formats and cache optimized images for a day (Lighthouse win).
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    // Local placeholder product art is authored as trusted SVG.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  // Keep the native better-sqlite3 (warehouse) external to the server bundle,
  // and tree-shake/optimize common client packages (smaller initial JS).
  experimental: {
    serverComponentsExternalPackages: ["better-sqlite3"],
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  // Baseline security headers applied to every route (middleware only runs on
  // /admin). These mitigate clickjacking, MIME-sniffing, referrer leakage, etc.
  async headers() {
    // Content-Security-Policy: locks down where resources can load from.
    // Next.js needs 'unsafe-inline' for its injected styles + hydration inline
    // scripts (a strict nonce-based CSP requires middleware and breaks static
    // optimization). 'unsafe-eval' is dev-only (React Refresh). connect-src
    // allows same-origin APIs + the AI/WhatsApp providers used by the app.
    const isDev = process.env.NODE_ENV !== "production";
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://openrouter.ai https://api.ultramsg.com" + (isDev ? " ws: http://localhost:*" : ""),
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "worker-src 'self' blob:",
      ...(isDev ? [] : ["upgrade-insecure-requests"]),
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // HSTS — force HTTPS for a year (incl. subdomains). Only emitted in
          // production so local http:// dev isn't pinned to https.
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
