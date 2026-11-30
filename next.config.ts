import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Affimatic revamp Phase 1: consolidated destinations
      {
        source: "/analytics",
        destination: "/home",
        permanent: false,
      },
      {
        source: "/campaigns",
        destination: "/outreach",
        permanent: false,
      },
      {
        source: "/invites",
        destination: "/outreach",
        permanent: false,
      },
      {
        source: "/automations",
        destination: "/outreach",
        permanent: false,
      },
      {
        source: "/creators",
        destination: "/discover?tab=lists",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
