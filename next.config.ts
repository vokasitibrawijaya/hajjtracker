import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the reverse proxy domain to access the dev server's HMR WebSocket.
  // Without this, the browser (connecting via haji.vokasioner.lol) cannot
  // establish a WebSocket to /_next/webpack-hmr on the local dev server.
  allowedDevOrigins: ["haji.vokasioner.lol"],
};

export default nextConfig;


