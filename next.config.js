/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.scdn.co", pathname: "**" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      // Legacy photos until `npm run migrate:legacy` copies them to Blob.
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        pathname: "**",
      },
    ],
  },
  // Share images read bundled fonts from disk at runtime.
  outputFileTracingIncludes: {
    "/api/og/license/[id]": ["./assets/fonts/**/*"],
  },
  async redirects() {
    return [
      { source: "/sgawd", destination: "/a/sgawd", permanent: true },
      { source: "/upload", destination: "/", permanent: false },
      { source: "/form", destination: "/", permanent: false },
      { source: "/anthem", destination: "/", permanent: false },
      { source: "/signature", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Private listen links: the key in the URL is the access, so keep it
        // out of referrers, search engines and shared caches.
        source: "/l/:key",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
