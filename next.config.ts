import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The local sentiment model (AI_PROVIDER=local) ships native ONNX
  // binaries — keep them out of the bundler and load from node_modules.
  serverExternalPackages: ["@xenova/transformers", "onnxruntime-node"],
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
