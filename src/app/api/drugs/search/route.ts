// 복용약 검색: 약품 DB(급여·비급여 28,359개 제품)에서 제품명·제품코드로 찾기
import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { searchProducts } from "@/lib/server/drugs";
import { handle, requireUserId } from "@/lib/server/http";

export const GET = handle(async (req: Request) => {
  await requireUserId();
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const rows = await searchProducts(prisma, q, 15);
  const classIds = [...new Set(rows.flatMap((r) => r.classIds.split(",")).filter(Boolean))];
  const classes = await prisma.drugClass.findMany({ where: { id: { in: classIds } } });
  const label = Object.fromEntries(classes.map((c) => [c.id, `${c.midName} · ${c.subName}`]));
  return NextResponse.json({ items: rows.map((r) => ({ ...r, classLabel: r.classIds.split(",").map((c) => label[c]).filter(Boolean).join(" / ") })) });
});
