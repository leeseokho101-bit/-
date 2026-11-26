/**
 * 복용약물 → 성분 → 약효군 → 소모 영양소 (업로드 '약품 약제분류·영양소 소모 DB')
 *  - 추천엔진사용 = Y (근거등급 A·B) 만 사용. C 등급·'보고 적음'은 표시하지 않음 (기획서 6쪽 요구)
 *  - 적용조건의 제형(경구/주사)과 복용기간(n년/개월 이상)을 확인
 *  - 복용주의 시트와 상호작용 규칙은 추천보다 먼저 표시
 */
import type { Knowledge } from "./knowledge";
import type { Facts, ResolvedMedication } from "./facts";

export interface MedNutrientLink { medIndex: number; nutrientCode: string; grade: string; mechanism: string; appText: string; citationIds: string[]; durationNote: string | null }
export interface NutrientRec {
  code: string; name: string; role: string | null; symptom: string | null;
  sources: { label: string; kind: "MED" | "LAB" }[]; grade: string | null; score: number; citationIds: string[];
  monitoring: string | null; text: string;
}
export interface DrugResult {
  meds: (ResolvedMedication & { hasDepletion: boolean })[];
  links: MedNutrientLink[];
  labLinks: { label: string; nutrientCode: string; text: string }[];
  nutrients: NutrientRec[];
  mechanisms: { med: string; text: string }[];
  cautions: { title: string; detail: string; citationIds: string[] }[];
  dietActions: string[];
  citationIds: string[];
}

const ids = (s: string | null | undefined) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);

function requiredMonths(cond: string): number | null {
  const y = cond.match(/(\d+)\s*년\s*이상/);
  if (y) return Number(y[1]) * 12;
  const m = cond.match(/(\d+)\s*개월\s*이상/);
  return m ? Number(m[1]) : null;
}

function routeOk(cond: string, route?: string | null) {
  if (!route) return true;
  if (cond.includes("경구") && route === "경구") return true;
  if (cond.includes("주사") && route === "주사") return true;
  return !cond.includes("경구") && !cond.includes("주사");
}

/** "tg>=150", "ggt>63|alt>40", "flag:GGT_HIGH" */
export function evalLabRule(rule: string, f: Facts): boolean {
  return rule.split("|").some((part) => {
    const p = part.trim();
    if (p.startsWith("flag:")) return f.flags.has(p.slice(5));
    const m = p.match(/^(\w+)\s*(>=|<=|>|<|==)\s*([\d.]+)$/);
    if (!m) return false;
    const v = (f.c as unknown as Record<string, number | null>)[m[1]];
    if (v == null) return false;
    const n = Number(m[3]);
    return m[2] === ">=" ? v >= n : m[2] === "<=" ? v <= n : m[2] === ">" ? v > n : m[2] === "<" ? v < n : v === n;
  });
}

export function computeDrugs(f: Facts, k: Knowledge, domainDelta: Record<string, number>): DrugResult {
  const links: MedNutrientLink[] = [];
  f.meds.forEach((m, i) => {
    for (const d of k.depletions.filter((x) => x.useInEngine && m.classIds.includes(x.classId))) {
      if (!routeOk(d.condition, m.route)) continue;
      const need = requiredMonths(d.condition);
      if (need != null && m.durationMonths != null && m.durationMonths < need) continue;
      const durationNote = need != null && m.durationMonths == null ? `${d.condition.replace(/^경구[·,]?\s*/, "")} 시` : null;
      links.push({ medIndex: i, nutrientCode: d.nutrientCode, grade: d.grade, mechanism: d.mechanism, appText: d.appText, citationIds: ids(d.citationIds), durationNote });
    }
  });

  // 검사 수치 기반 (예: 중성지방 150 이상 → 오메가3)
  const labLinks: DrugResult["labLinks"] = [];
  if ((f.c.tg ?? 0) >= 150) labLinks.push({ label: `중성지방 ${f.c.tg} mg/dL`, nutrientCode: "OMEGA3", text: `중성지방 관리 (${f.c.tg} → 150 미만)` });

  const gradeW = (g: string | null) => (g === "A" ? 2 : g === "B" ? 1 : 0.5);
  // 관련 장기 나이 가중치: 영양소가 관여하는 장기 영역이 나이보다 늙었으면 가산
  const organ: Record<string, string> = { VIT_B12: "VASCULAR", FOLATE: "VASCULAR", COQ10: "VASCULAR", MG: "VASCULAR", K: "VASCULAR", CA: "BODY", VIT_D: "BODY", OMEGA3: "VASCULAR" };
  const byNut = new Map<string, NutrientRec>();
  for (const l of links) {
    const n = k.nutrients[l.nutrientCode];
    const cur = byNut.get(l.nutrientCode) ?? {
      code: l.nutrientCode, name: n?.name ?? l.nutrientCode, role: n?.role ?? null, symptom: n?.symptom ?? null,
      sources: [], grade: l.grade, score: 0, citationIds: [], monitoring: null, text: l.appText,
    };
    const medName = f.meds[l.medIndex].ingredient;
    if (!cur.sources.some((s) => s.label === medName)) cur.sources.push({ label: medName, kind: "MED" });
    cur.score += gradeW(l.grade);
    if (l.grade === "A") cur.grade = "A";
    cur.citationIds = [...new Set([...cur.citationIds, ...l.citationIds])];
    cur.monitoring ??= k.depletions.find((d) => d.nutrientCode === l.nutrientCode && d.monitoring)?.monitoring ?? null;
    byNut.set(l.nutrientCode, cur);
  }
  for (const l of labLinks) {
    const n = k.nutrients[l.nutrientCode];
    const cur = byNut.get(l.nutrientCode) ?? { code: l.nutrientCode, name: n?.name ?? l.nutrientCode, role: n?.role ?? null, symptom: n?.symptom ?? null, sources: [], grade: null, score: 0, citationIds: ["DIET-LIPID"], monitoring: null, text: l.text };
    cur.sources.push({ label: `검사: ${l.label}`, kind: "LAB" });
    cur.score += 0.5;
    byNut.set(l.nutrientCode, cur);
  }
  for (const r of byNut.values()) {
    const dom = organ[r.code];
    if (dom && (domainDelta[dom] ?? 0) > 0) r.score *= 1 + Math.min(domainDelta[dom], 5) / 10;
  }
  const nutrients = [...byNut.values()].sort((a, b) => b.score - a.score);

  // 기전 설명 (약효군 1회씩)
  const mechanisms: DrugResult["mechanisms"] = [];
  const seenMech = new Set<string>();
  for (const l of links) {
    const med = f.meds[l.medIndex];
    const key = `${med.ingredient}`;
    if (seenMech.has(key)) continue;
    seenMech.add(key);
    mechanisms.push({ med: med.ingredient, text: l.mechanism });
  }

  // 주의: 복용주의 시트 + 상호작용 규칙
  const cautions: DrugResult["cautions"] = [];
  const dietActions = new Set<string>();
  const seen = new Set<string>();
  for (const c of k.cautions.filter((c) => f.medClassIds.has(c.classId))) {
    const key = `${c.cautionId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cautions.push({ title: `${k.drugClasses[c.classId]?.subName ?? c.classId} + ${c.nutrientName}`, detail: c.content, citationIds: ids(c.citationIds) });
  }
  for (const r of k.interactions) {
    const byClass = r.classIds && ids(r.classIds).some((c) => f.medClassIds.has(c));
    const byLab = r.labRule && evalLabRule(r.labRule, f);
    if (!byClass && !byLab) continue;
    // 오메가3 + 항응고제 는 오메가3 를 추천할 때만
    if (r.id === "X-OMEGA3-ANTICOAG" && !byNut.has("OMEGA3")) continue;
    if (r.id === "X-OMEGA3-ANTICOAG" && !byClass) continue;
    cautions.push({ title: r.title, detail: r.detail, citationIds: ids(r.citationIds) });
    if (r.dietAction) dietActions.add(r.dietAction);
  }

  const meds = f.meds.map((m, i) => ({ ...m, hasDepletion: links.some((l) => l.medIndex === i) }));
  const citationIds = [...new Set([...nutrients.flatMap((n) => n.citationIds), ...cautions.flatMap((c) => c.citationIds)])];
  return { meds, links, labLinks, nutrients, mechanisms, cautions, dietActions: [...dietActions], citationIds };
}
