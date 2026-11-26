import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { hashCode } from "@/lib/server/emailCode";

const Body = z.object({ email: z.string().email(), code: z.string().regex(/^\d{6}$/) });

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const { email, code } = Body.parse(await req.json());
  const row = await prisma.emailCode.findFirst({ where: { userId, email, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!row || row.codeHash !== hashCode(code, email)) throw new HttpError(400, "인증 코드가 맞지 않거나 만료되었습니다.");
  await prisma.$transaction([
    prisma.emailCode.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: userId }, data: { email, emailVerified: new Date() } }),
  ]);
  return NextResponse.json({ ok: true });
});
