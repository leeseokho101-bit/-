// 분석 실행 → 결과지 생성
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { createReport, MissingDataError } from "@/lib/server/report";

const Body = z.object({ checkupId: z.string().optional() });

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const { checkupId } = Body.parse(await req.json().catch(() => ({})));
  try {
    const r = await createReport(prisma, userId, checkupId);
    return NextResponse.json({ id: r.id });
  } catch (e) {
    if (e instanceof MissingDataError) throw new HttpError(400, e.message);
    throw e;
  }
});
