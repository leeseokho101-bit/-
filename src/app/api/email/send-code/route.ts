// 이메일 인증 코드 발송 (6자리, 10분 유효, 1분에 1회)
import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { sendMail } from "@/lib/server/mail";
import { hashCode } from "@/lib/server/emailCode";

export const runtime = "nodejs";
const Body = z.object({ email: z.string().email() });

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const { email } = Body.parse(await req.json());
  const taken = await prisma.user.findFirst({ where: { email, NOT: { id: userId } } });
  if (taken) throw new HttpError(409, "이미 다른 계정에서 사용 중인 이메일입니다.");
  const recent = await prisma.emailCode.findFirst({ where: { userId, createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent) throw new HttpError(429, "1분 후에 다시 요청해 주세요.");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.emailCode.create({ data: { userId, email, codeHash: hashCode(code, email), expiresAt: new Date(Date.now() + 10 * 60_000) } });
  const out = await sendMail({
    to: email,
    subject: "[알파에이지] 이메일 인증 코드",
    text: `알파에이지 인증 코드는 ${code} 입니다. 10분 안에 입력해 주세요.`,
    html: `<p>알파에이지 인증 코드</p><p style="font-size:28px;font-weight:800;letter-spacing:4px;color:#7A22D6">${code}</p><p>10분 안에 입력해 주세요.</p>`,
  });
  return NextResponse.json({ ok: true, delivered: out.delivered, ...(out.delivered || process.env.NODE_ENV === "production" ? {} : { devCode: code }) });
});
