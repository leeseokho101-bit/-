/** 복용약 입력(제품코드 또는 이름) → 약품 DB 의 성분·약효군으로 연결 */
import type { PrismaClient } from "@prisma/client";
import type { MedicationInput } from "../types";
import type { ResolvedMedication } from "../engine/facts";

const SALT = /(베실산염|말레산염|염산염|칼슘삼수화물|칼슘|나트륨세스키히드레이트|나트륨|칼륨|마그네슘삼수화물|마그네슘|메실산염|타르타르산염|숙신산염|푸마르산염|황산염|수화물|무수물|이수화물|삼수화물|세스키히드레이트|히드레이트)$/;

/** "로바스크정(암로디핀베실산염)_(6.944mg/1정)" → "암로디핀" */
export function ingredientFromProductName(name: string): string {
  const m = name.match(/\(([^()]+)\)(?:_|$)/);
  let ing = (m ? m[1] : name.replace(/_.*/, "")).split(/[,·]/)[0].trim();
  for (let i = 0; i < 3; i++) ing = ing.replace(SALT, "");
  return ing || name;
}

export async function searchProducts(prisma: PrismaClient, q: string, take = 20) {
  const term = q.trim();
  if (term.length < 2) return [];
  const rows = await prisma.drugProduct.findMany({
    where: { OR: [{ name: { contains: term } }, { code: term }] },
    take, orderBy: [{ ingredientCount: "asc" }, { name: "asc" }],
  });
  return rows.map((r) => ({ code: r.code, name: r.name, company: r.company, route: r.route, displayType: r.displayType, classIds: r.classIds }));
}

export async function resolveMedications(prisma: PrismaClient, meds: MedicationInput[]): Promise<ResolvedMedication[]> {
  const out: ResolvedMedication[] = [];
  for (const m of meds) {
    let p = m.productCode ? await prisma.drugProduct.findUnique({ where: { code: m.productCode } }) : null;
    if (!p) {
      // 이름만 있으면: 이름이 포함된 경구 단일성분 제품 → 아무 제품 순으로 대표 선택
      p = (await prisma.drugProduct.findFirst({ where: { name: { contains: m.name }, route: "경구", ingredientCount: 1 }, orderBy: { code: "asc" } }))
        ?? (await prisma.drugProduct.findFirst({ where: { name: { contains: m.name } }, orderBy: { code: "asc" } }));
    }
    const classIds = p?.classIds ? p.classIds.split(",").filter(Boolean) : [];
    const cls = classIds.length ? await prisma.drugClass.findMany({ where: { id: { in: classIds } } }) : [];
    out.push({
      name: p?.name ?? m.name,
      productCode: p?.code ?? null,
      classIds,
      classLabel: cls.map((c) => `${c.midName} · ${c.subName}`).join(" / ") || "분류 정보 없음",
      ingredient: p ? ingredientFromProductName(p.name) : m.name,
      route: p?.route ?? null,
      durationMonths: m.durationMonths ?? null,
    });
  }
  return out;
}
