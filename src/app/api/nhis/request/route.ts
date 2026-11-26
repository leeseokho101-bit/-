// 공단 연동 1단계: 간편인증 요청
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { nhisProvider } from "@/lib/server/nhis";

const Body = z.object({ authMethod: z.enum(["KAKAO", "NAVER", "PASS", "TOSS"]) });

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const { authMethod } = Body.parse(await req.json());
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.name || !user.birthDate || !user.phone) throw new HttpError(400, "회원 정보(이름·생년월일·휴대폰)를 먼저 입력해 주세요.");
  const p = nhisProvider();
  const link = await prisma.nhisLink.create({ data: { userId, provider: p.name, status: "PENDING" } });
  try {
    const r = await p.startAuth({ name: user.name, birthDate: user.birthDate.toISOString().slice(0, 10), phone: user.phone, authMethod });
    await prisma.nhisLink.update({ where: { id: link.id }, data: { jobRef: r.jobRef } });
    return NextResponse.json({ linkId: link.id, provider: p.name, message: r.message });
  } catch (e) {
    await prisma.nhisLink.update({ where: { id: link.id }, data: { status: "FAILED", error: String(e), finishedAt: new Date() } });
    throw e;
  }
});
