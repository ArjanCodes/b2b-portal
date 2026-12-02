import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: "form-action 'self'",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "same-origin",
  },
  {
    key: "Permissions-Policy",
    value: "geolocation=(), camera=(), microphone=()",
  },
];

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@node-rs/argon2",
    "@node-rs/bcrypt",
    "bson",
    "winston",
  ],
  // Course descriptions are read from disk at runtime via a dynamic path
  // (features/courses/content), which the tracer can't infer statically.
  // Explicitly include them so they ship in the standalone output.
  outputFileTracingIncludes: {
    "/dashboard/courses/[courseId]/order": [
      "./src/features/courses/content/**/*.md",
    ],
    "/dashboard/courses/[courseId]/seats": [
      "./src/features/courses/content/**/*.md",
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  agentRules: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Apply these headers to all routes in your application.
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        // Apply these headers to all routes in your application.
        source: "/",
        headers: securityHeaders,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "files.stripe.com",
        port: "",
      },
      {
        protocol: "https",
        hostname: "kajabi-storefronts-production.kajabi-cdn.com",
        port: "",
      },
    ],
    qualities: [75, 85],
  },
  output: "standalone",
};

export default nextConfig;
