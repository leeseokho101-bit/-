/**
 * 공단 데이터 적재 API (서버 간 연동용)
 * 외부 연동 서버가 공단에서 받은 데이터를 NhisBundle 형식으로 넣습니다.
 *   POST /api/nhis/import
 *   Authorization: Bearer <NHIS_IMPORT_TOKEN>
 *   { "userId": "...", "bundle": { "checkups": [...], "questionnaire": {...}, "medications": [...], "costs": [...] } }
 */
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, HttpError } from "@/lib/server/http";
import { BundleSchema, saveBundle } from "@/lib/server/ingest";
import type { NhisBundle } from "@/lib/server/nhis";

const Body = z.object({ userId: z.string(), bundle: BundleSchema });

export const POST = handle(async (req: Request) => {
  const want = process.env.NHIS_IMPORT_TOKEN;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!want || want.length !== got.length || !timingSafeEqual(Buffer.from(want), Buffer.from(got))) throw new HttpError(401, "인증 실패");
  const { userId, bundle } = Body.parse(await req.json());
  if (!(await prisma.user.findUnique({ where: { id: userId } }))) throw new HttpError(404, "사용자를 찾을 수 없습니다.");
  const ids = await saveBundle(prisma, userId, bundle as NhisBundle, "NHIS_API", bundle);
  return NextResponse.json({ ok: true, checkupIds: ids });
});
