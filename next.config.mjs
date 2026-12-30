/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // Oculta el encabezado X-Powered-By: Next.js (ISO 27001 A.8.9)
  serverExternalPackages: ["pg"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://unpkg.com https://cdnjs.cloudflare.com https://apis.google.com https://accounts.google.com`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com https://cdnjs.cloudflare.com",
              "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://unpkg.com https://cdnjs.cloudflare.com https://lh3.googleusercontent.com https://*.googleusercontent.com",
              "font-src 'self' https://fonts.gstatic.com data:",
              `connect-src 'self'${isProd ? "" : " ws: wss:"} https://*.tile.openstreetmap.org https://router.project-osrm.org https://nominatim.openstreetmap.org https://accounts.google.com https://oauth2.googleapis.com https://www.googleapis.com https://unpkg.com https://cdnjs.cloudflare.com`,
              "worker-src 'self' blob:",
              "child-src 'self' blob: https://maps.google.com https://www.google.com",
              "frame-src 'self' https://accounts.google.com https://maps.google.com https://www.google.com",
              "object-src 'none'",
              "base-uri 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
