// 수기 입력 (공단 데이터를 직접 입력 — 공단 API 가 어려울 때 / 사진 판독 결과 확인 후 저장)
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, requireUserId } from "@/lib/server/http";
import { CheckupSchema, CostSchema, MedicationSchema, saveBundle } from "@/lib/server/ingest";
import { buildInput } from "@/lib/server/report";

const Body = z.object({
  source: z.enum(["MANUAL", "OCR"]).default("MANUAL"),
  checkup: CheckupSchema,
  answers: z.record(z.string(), z.unknown()),
  medications: z.array(MedicationSchema),
  costs: z.array(CostSchema),
});

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const b = Body.parse(await req.json());
  const [checkupId] = await saveBundle(prisma, userId, { checkups: [b.checkup], questionnaire: b.answers, medications: b.medications, costs: b.costs }, b.source);
  return NextResponse.json({ ok: true, checkupId });
});

// 입력 화면 채우기용: 최근 입력값
export const GET = handle(async () => {
  const userId = await requireUserId();
  try {
    const { input } = await buildInput(prisma, userId);
    return NextResponse.json({ input });
  } catch {
    return NextResponse.json({ input: null });
  }
});
