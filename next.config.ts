import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Partially prerender every page's static frame (the AppShell skeleton); page data stays per-user and uncached.
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
