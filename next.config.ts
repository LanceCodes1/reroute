import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Temporary until M3 landing page: / sends visitors to the program list.
  redirects: async () => [{ source: "/", destination: "/programs", permanent: false }],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Pin the root to this repo so a stray lockfile in a parent folder is ignored.
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
