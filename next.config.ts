import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow phones on your local Wi-Fi to reach the dev server. Next 16 blocks
  // cross-origin dev requests by default. These wildcards cover the common
  // home-router subnets. If your PC's LAN IP doesn't match, add it here
  // (run `ipconfig` to find it, e.g. add "192.168.0.42").
  allowedDevOrigins: [
    "192.168.0.*",
    "192.168.1.*",
    "192.168.2.*",
    "10.0.0.*",
    "10.0.1.*",
    "172.20.10.*",
  ],
};

export default nextConfig;
