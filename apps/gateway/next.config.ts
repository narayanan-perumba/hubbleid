import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.29.63", "127.0.0.1:3000", "localhost:3000", "marrow-catnip-antics.ngrok-free.dev"],
  serverExternalPackages: ["@prisma/client", "pg", "@prisma/adapter-pg"],
  transpilePackages: ["@hubbleid/digilocker-adapter", "@hubbleid/sdk"],
};

export default nextConfig;
