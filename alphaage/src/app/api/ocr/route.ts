// 사진 입력: 검진 결과지·약 봉투 사진 → 수치·약 이름 판독 (저장 전 사용자 확인)
import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { searchProducts } from "@/lib/server/drugs";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { OcrUnavailableError, readHealthDocument } from "@/lib/server/ocr";

export const runtime = "nodejs";
export const maxDuration = 120;

export const POST = handle(async (req: Request) => {
  await requireUserId();
  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (!files.length) throw new HttpError(400, "사진을 올려 주세요.");
  if (files.some((f) => f.size > 10 * 1024 * 1024)) throw new HttpError(400, "사진은 한 장에 10MB 이하로 올려 주세요.");
  try {
    const results = await Promise.all(files.map(async (f) => readHealthDocument(Buffer.from(await f.arrayBuffer()), f.type)));
    // 여러 장이면 값이 있는 쪽을 합침
    const merged = results.reduce((acc, r) => ({
      ...acc,
      examDate: acc.examDate ?? r.examDate,
      checkup: Object.fromEntries(Object.entries(r.checkup).map(([key, v]) => [key, (acc.checkup as Record<string, unknown>)[key] ?? v])) as typeof r.checkup,
      medications: [...acc.medications, ...r.medications],
      unreadable: [...acc.unreadable, ...r.unreadable],
    }));
    // 약 이름 → 약품 DB 후보
    const meds = await Promise.all(merged.medications.map(async (m) => {
      const key = m.name.replace(/\(.*\)/, "").replace(/(정|캡슐|서방정|필름코팅정|시럽)?\s*\d.*$/, "").trim();
      const cands = await searchProducts(prisma, key.length >= 2 ? key : m.name, 5);
      return { ...m, candidates: cands.map((c) => ({ code: c.code, name: c.name })) };
    }));
    return NextResponse.json({ result: { ...merged, medications: meds } });
  } catch (e) {
    if (e instanceof OcrUnavailableError) throw new HttpError(503, e.message);
    throw e;
  }
});
