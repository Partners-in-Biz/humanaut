import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma", "playwright", "@react-pdf/renderer"],
};

export default nextConfig;
