import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["playwright-core", "@prisma/client", "nodemailer"],
};
export default config;
