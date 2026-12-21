/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: "/free-startup-and-bussiness-clarity-session",
        destination: "/free-startup-and-business-clarity-session",
        permanent: true,
      },
      {
        source: "/course",
        destination: "/full-program",
        permanent: true,
      },
      {
        source: "/course/:path*",
        destination: "/full-program",
        permanent: true,
      },
      {
        source: "/business-assessment",
        destination: "/business-readiness-assessment",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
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
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
