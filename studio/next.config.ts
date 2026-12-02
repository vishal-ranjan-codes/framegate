import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/**": [
      "./public/showcase/**/*.json",
      "./public/showcase/**/*.jsonl",
      "./public/showcase/**/*.md",
      "./public/showcase/**/*.css",
      "./public/showcase/**/*.html",
      "./public/showcase/**/*.svg",
    ],
  },
  outputFileTracingExcludes: {
    "/**": [
      "./public/showcase/**/*.mp4",
      "./public/showcase/**/*.png",
      "./public/showcase/**/*.mp3",
    ],
  },
};

export default nextConfig;
