// 가입 기본 정보: 이름 · 성별 · 생년월일 · 전화번호 (이메일은 인증 코드로 확인)
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";

const Body = z.object({
  name: z.string().trim().min(1).max(40),
  gender: z.enum(["M", "F"]),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phone: z.string().regex(/^01[016789]-?\d{3,4}-?\d{4}$/, "휴대폰 번호 형식을 확인해 주세요."),
});

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const b = Body.parse(await req.json());
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.emailVerified) throw new HttpError(400, "이메일 인증을 먼저 완료해 주세요.");
  await prisma.user.update({
    where: { id: userId },
    data: { name: b.name, gender: b.gender, birthDate: new Date(b.birthDate), phone: b.phone.replace(/\D/g, "").replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3"), onboardedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
});
