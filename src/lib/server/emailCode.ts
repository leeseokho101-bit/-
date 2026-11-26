import { createHash } from "node:crypto";
export const hashCode = (code: string, email: string) => createHash("sha256").update(`${email}:${code}:${process.env.AUTH_SECRET ?? ""}`).digest("hex");
