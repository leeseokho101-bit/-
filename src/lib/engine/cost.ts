/**
 * 진료비 — 기획서 8쪽
 *  - 최근 3년: 나 vs 동일 성별·연령대 평균 vs 전체 평균
 *  - 향후 5년: (동일 연령 평균 × 나의 진료비 비율) + 질환 발생으로 추가되는 진료비
 *      추가 진료비(연) = Σ 질환 [ 누적 발생 가중치(t) × 연간 진료비 + 해당 연도 가중치 × 발생 첫해 비용 ]
 *      가중치 = 같은 성·연령 5년 발생률(DiseaseCost.baseInc5y) × 위험비 — 계산 내부에서만 쓰고,
 *      결과지에는 확률 대신 위험도(높음·다소 높음·평균)로 표시합니다.
 *  - 이미 진단·복약 중인 질환은 나의 진료비 비율에 이미 반영된 것으로 보고 추가하지 않음
 */
import { setting, type Knowledge } from "./knowledge";
import type { Facts } from "./facts";
import type { DiseaseResult } from "./disease";
import type { CancerResult } from "./cancer";
import type { CostInput } from "../types";

export interface CostResult {
  history: { year: number; mine: number | null; sameAge: number; national: number | null }[];
  ratio: number | null;
  projection: { year: number; base: number; added: number; total: number }[];
  total5y: number; sameAge5y: number; gap5y: number; selfPay5y: number;
  // 결과지에는 발생확률 대신 위험도(같은 성·연령 평균 대비)만 표시
  drivers: { code: string; name: string; reason: string; rr: number; level: "risk" | "warn" | "mid"; levelLabel: string; added5y: number }[];
  existing: string[];
  provisional: boolean;
}

export function computeCost(f: Facts, k: Knowledge, costs: CostInput[], disease: DiseaseResult, cancer: CancerResult): CostResult {
  const growth = setting<number>(k, "cost.growth", 0.05);
  const selfPayRate = setting<number>(k, "cost.selfPayRate", 0.32);
  const national = setting<Record<string, number>>(k, "cost.nationalAvg", {});
  const examYear = new Date(f.examDate).getFullYear();
  const birthYear = new Date(f.birthDate).getFullYear();

  const avgFor = (year: number) => {
    const age = year - birthYear;
    const rows = k.costStats.filter((r) => r.sex === f.sex && age >= r.ageFrom && age <= r.ageTo);
    if (!rows.length) return 0;
    const exact = rows.find((r) => r.year === year);
    if (exact) return exact.avgCost;
    const last = rows.sort((a, b) => b.year - a.year)[0];
    return Math.round(last.avgCost * Math.pow(1 + growth, year - last.year));
  };

  const years = [examYear - 2, examYear - 1, examYear];
  const history = years.map((y) => ({ year: y, mine: costs.find((c) => c.year === y)?.totalCost ?? null, sameAge: avgFor(y), national: national[String(y)] ?? null }));
  const withMine = history.filter((h) => h.mine != null);
  const ratio = withMine.length ? Math.max(0.3, Math.min(5, withMine.reduce((s, h) => s + h.mine!, 0) / withMine.reduce((s, h) => s + h.sameAge, 0))) : null;

  // 이미 있는 질환 (진단·복약)
  const existing: string[] = [];
  if (f.flags.has("HTN_140") && (f.a.dxHypertension || [...f.medClassIds].some((i) => ["ACEI", "ARB", "CCB", "BB", "THIAZIDE"].includes(i)))) existing.push("HTN");
  if (f.flags.has("DIABETES")) existing.push("DM");
  if (f.a.dxDyslipidemia || f.medClassIds.has("STATIN")) existing.push("DYSLIPIDEMIA");

  // 앞으로 생길 수 있는 질환 — 개인 5년 발생확률 = 같은 성·연령 5년 발생률 × 위험비
  //   질환: 위험비 = exp(β_age × 위험나이 차이)   암: 위험비 = 평균 대비 배수
  const candidates: { code: string; name: string; reason: string; p5: number; rr: number }[] = [];
  for (const d of disease.list.filter((d) => ["METS", "DEMENTIA", "STROKE", "CHD"].includes(d.code) && d.delta > 0)) {
    const base = k.diseaseCosts[d.code]?.baseInc5y ?? 0;
    candidates.push({ code: d.code, name: d.name, reason: `${d.name} 위험나이 +${d.delta}세`, p5: Math.min(0.9, base * d.rr), rr: d.rr });
  }
  for (const c of cancer.list.filter((c) => (c.rr ?? 0) > 1.2).slice(0, 3)) {
    const base = k.diseaseCosts.CANCER?.baseInc5y ?? 0;
    candidates.push({ code: "CANCER", name: c.name, reason: `${c.name} 평균의 ${c.rr}배`, p5: Math.min(0.9, base * (c.rr ?? 1)), rr: c.rr ?? 1 });
  }

  const projection: CostResult["projection"] = [];
  const driverTotals = new Map<string, number>();
  for (let t = 1; t <= 5; t++) {
    const y = examYear + t;
    const base = Math.round(avgFor(y) * (ratio ?? 1));
    let added = 0;
    for (const c of candidates) {
      const dc = k.diseaseCosts[c.code];
      if (!dc) continue;
      // 해당 연도까지 누적 발생확률 × 연간 진료비 + 해당 연도 발생확률 × 발생 첫해 비용
      const add = (c.p5 * t) / 5 * dc.annualCost + (c.p5 / 5) * (dc.onsetCost ?? 0);
      added += add;
      const key = `${c.code}:${c.name}`;
      driverTotals.set(key, (driverTotals.get(key) ?? 0) + add);
    }
    added = Math.round(added);
    projection.push({ year: y, base, added, total: base + added });
  }
  const total5y = projection.reduce((s, p) => s + p.total, 0);
  const sameAge5y = projection.reduce((s, p) => s + avgFor(p.year), 0);
  const riskLevel = (rr: number) => (rr >= 2 ? { level: "risk" as const, levelLabel: "위험도 높음" } : rr >= 1.2 ? { level: "warn" as const, levelLabel: "위험도 다소 높음" } : { level: "mid" as const, levelLabel: "위험도 평균" });
  const drivers = candidates.map((c) => ({ code: c.code, name: c.name, reason: c.reason, rr: Math.round(c.rr * 10) / 10, ...riskLevel(c.rr), added5y: Math.round(driverTotals.get(`${c.code}:${c.name}`) ?? 0) }))
    .sort((a, b) => b.added5y - a.added5y);

  return {
    history, ratio: ratio != null ? Math.round(ratio * 100) / 100 : null, projection,
    total5y, sameAge5y, gap5y: total5y - sameAge5y, selfPay5y: Math.round(total5y * selfPayRate), drivers, existing,
    provisional: k.costStats.some((c) => c.provisional),
  };
}
