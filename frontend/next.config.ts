import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const apiOrigin = process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL;
    if (process.env.NODE_ENV !== "development" || !apiOrigin || apiOrigin === "same-origin"
        || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(apiOrigin).hostname)) {
      return [];
    }
    return [{
      source: "/api/v1/admin/:path*",
      destination: `${apiOrigin.replace(/\/+$/, "")}/api/v1/admin/:path*`,
    }];
  },
  images: {
    remotePatterns: [
      // Backend-delivered fixed Cloudinary derivatives (production).
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      // Memory-profile backend development placeholder media host.
      {
        protocol: "https",
        hostname: "images.example.test",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
