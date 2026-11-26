// 공단 연동 2단계: 인증 완료 후 검진·문진·투약·진료비 조회 및 저장
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { saveBundle } from "@/lib/server/ingest";
import { nhisProvider } from "@/lib/server/nhis";

const Body = z.object({ linkId: z.string() });

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const { linkId } = Body.parse(await req.json());
  const link = await prisma.nhisLink.findFirst({ where: { id: linkId, userId, status: "PENDING" } });
  if (!link?.jobRef) throw new HttpError(404, "인증 요청을 찾을 수 없습니다. 다시 시도해 주세요.");
  try {
    const bundle = await nhisProvider().complete(link.jobRef);
    const ids = await saveBundle(prisma, userId, bundle, "NHIS_API", bundle);
    await prisma.nhisLink.update({ where: { id: link.id }, data: { status: "DONE", finishedAt: new Date() } });
    return NextResponse.json({ ok: true, checkups: ids.length, medications: bundle.medications.length, costs: bundle.costs.length });
  } catch (e) {
    await prisma.nhisLink.update({ where: { id: link.id }, data: { status: "FAILED", error: String(e), finishedAt: new Date() } });
    throw e;
  }
});
