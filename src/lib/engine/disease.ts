/**
 * 질환별 위험나이 — 지표 나이의 가중평균
 *
 *  위험나이 차이 = Σ(지표 나이 × 가중치) ÷ Σ 가중치     (최대 ±10세)
 *   - 지표 나이 : 생체나이와 같은 방식 — 같은 성별·나이 평균 대비 z 를 표준정규분포로 환산 20×(Φ(z)−0.5)
 *                 (혈압약 등 복용약으로 보정하지 않고 측정값 그대로)
 *   - 예/아니오 요인(흡연·과음·운동 부족) : 해당하면 ln(위험비) ÷ β_age 세(최대 10), 아니면 0세
 *   - 가중치 = ln(위험비) — 논문에서 영향이 큰 지표일수록 더 크게 반영
 *  관리 인사이트: 그 지표를 같은 나이 평균(0세)으로 되돌리면 질환 나이가 '지표 나이 × 비중' 만큼 줄어듦
 */
import { clip, indicatorValue, round1, roundHalf, type Facts } from "./facts";
import { indicatorAge, levelOfYears } from "./bioAge";
import { setting, type Knowledge, type Level } from "./knowledge";

export interface DiseaseFactorResult {
  code: string; label: string; display: string; present: boolean;
  indicatorYears: number; // 지표 자체의 나이 차이 (세)
  weightShare: number; // 이 질환에서의 비중 (0~1)
  years: number; // 질환 나이에 대한 기여 = 지표 나이 × 비중 (세, + 는 위험을 올림)
  reduction: number | null; // 관리 시 감소폭 (세)
  maintainOnly: boolean;
  advice: string | null; citationIds: string[]; provisional: boolean;
}
export interface DiseaseRisk {
  code: string; name: string; delta: number; riskAge: number; level: Level; levelLabel: string;
  rr: number; // 같은 나이 기준 대비 위험비 = exp(β_age × Δ)
  factors: DiseaseFactorResult[]; causes: DiseaseFactorResult[]; totalReduction: number;
  insight: string | null; bodyPart: string | null; citationIds: string[]; provisional: boolean; rank: number;
  metsCriteria?: { name: string; value: string; hit: boolean }[]; metsCount?: number;
}
export interface CauseLink { code: string; label: string; display: string; diseases: string[]; years: number }
export interface DiseaseResult {
  list: DiseaseRisk[]; // 위험 순서
  causeGraph: { causes: CauseLink[]; topCause: CauseLink | null; diseases: { code: string; name: string; delta: number; causeCount: number; advice: string | null }[] };
}

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const ids = (s: string | null) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);

function displayOf(f: Facts, code: string, label: string): string {
  const v = indicatorValue(f, code);
  if (v != null) return `${label} ${fmt(v)}`;
  return f.flagDetail[code] ?? label;
}

function metsCriteria(f: Facts) {
  const c = f.c, M = f.sex === "M";
  const htnMed = ["ACEI", "ARB", "CCB", "BB", "THIAZIDE", "LOOP", "K_SPARING", "ANTIHTN_OTHER"].some((i) => f.medClassIds.has(i));
  const dmMed = f.flags.has("DIABETES") && !((c.fbg ?? 0) >= 126);
  const list = [
    { name: "복부비만", value: c.waist != null ? `허리 ${c.waist}cm` : "-", hit: (c.waist ?? 0) >= (M ? 90 : 85) },
    { name: "혈압", value: c.sbp != null ? `${c.sbp}/${c.dbp ?? "-"}` : "-", hit: (c.sbp ?? 0) >= 130 || (c.dbp ?? 0) >= 85 || htnMed },
    { name: "중성지방", value: c.tg != null ? String(c.tg) : "-", hit: (c.tg ?? 0) >= 150 },
    { name: "HDL", value: c.hdl != null ? String(c.hdl) : "-", hit: c.hdl != null && c.hdl < (M ? 40 : 50) },
    { name: "공복혈당", value: c.fbg != null ? String(c.fbg) : "-", hit: (c.fbg ?? 0) >= 100 || dmMed },
  ];
  return { list, count: list.filter((x) => x.hit).length };
}

const LOWER_WORSE = new Set(["hdl", "egfr"]);

function computeWeighted(f: Facts, k: Knowledge, d: Knowledge["diseases"][number]): DiseaseRisk {
  const CLIP = setting<number>(k, "disease.riskClip", 10);
  const bAge = d.betaAge ?? Math.log(2) / 10;
  const raw: { df: Knowledge["diseaseFactors"][number]; years: number; w: number; present: boolean; display: string; provisional: boolean }[] = [];
  for (const df of k.diseaseFactors.filter((x) => x.diseaseCode === d.code && (x.sex === "B" || x.sex === f.sex))) {
    const w = Math.abs(Math.log(df.hr ?? 1));
    if (df.kind === "BINARY") {
      const present = f.flags.has(df.factorCode);
      raw.push({ df, w, present, years: present ? Math.min(CLIP, w / bAge) : 0, display: present ? (f.flagDetail[df.factorCode] ?? df.label) : df.label, provisional: df.provisional });
    } else {
      const a = indicatorAge(f, k, df.factorCode, LOWER_WORSE.has(df.factorCode) ? -1 : 1);
      if (!a) continue; // 값이 없으면 이 지표는 빼고 나머지로 가중평균
      raw.push({ df, w, present: a.years > 0, years: a.years, display: displayOf(f, df.factorCode, df.label), provisional: df.provisional || a.provisional });
    }
  }
  const sw = raw.reduce((s, r) => s + r.w, 0) || 1;
  const factors: DiseaseFactorResult[] = raw.map((r) => {
    const share = r.w / sw, contrib = r.years * share;
    return {
      code: r.df.factorCode, label: r.df.label, display: r.display, present: r.present,
      indicatorYears: round1(r.years), weightShare: Math.round(share * 1000) / 1000, years: round1(contrib),
      reduction: contrib > 0 && r.df.modifiable ? round1(contrib) : null, maintainOnly: contrib > 0 && !r.df.modifiable,
      advice: r.df.advice, citationIds: ids(r.df.citationIds), provisional: r.provisional,
    };
  });
  const delta = roundHalf(clip(raw.reduce((s, r) => s + r.years * (r.w / sw), 0), -CLIP, CLIP));
  const extra = d.code === "METS" ? (() => { const mc = metsCriteria(f); return { metsCriteria: mc.list, metsCount: mc.count }; })() : {};
  return finish(f, d, factors, delta, extra);
}

function finish(f: Facts, d: Knowledge["diseases"][number], factors: DiseaseFactorResult[], delta: number, extra: Partial<DiseaseRisk> = {}): DiseaseRisk {
  const lv = levelOfYears(delta);
  const causes = factors.filter((x) => x.years > 0).sort((a, b) => b.years - a.years);
  const red = factors.filter((x) => (x.reduction ?? 0) > 0).sort((a, b) => (b.reduction ?? 0) - (a.reduction ?? 0));
  const totalReduction = round1(red.reduce((s, x) => s + (x.reduction ?? 0), 0));
  const insight = red.length
    ? `${red.slice(0, 2).map((x) => x.advice ?? x.label).join(", ")}${red.length > 2 ? " 등" : ""}을(를) 지키면 ${d.name} 위험나이가 약 ${fmt(Math.min(totalReduction, Math.max(delta, 0) || totalReduction))}세 젊어집니다.`
    : null;
  return {
    code: d.code, name: d.name, delta, riskAge: round1(f.age + delta), level: lv.level, levelLabel: lv.label,
    rr: Math.round(Math.exp((d.betaAge ?? Math.log(2) / 10) * delta) * 100) / 100,
    factors, causes, totalReduction, insight, bodyPart: d.bodyPart, citationIds: ids(d.citationIds),
    provisional: d.provisional || factors.some((x) => x.provisional), rank: 0, ...extra,
  };
}

export function computeDiseases(f: Facts, k: Knowledge): DiseaseResult {
  const map: Record<string, DiseaseRisk> = {};
  for (const d of k.diseases) {
    if (d.method !== "MAX_OF") map[d.code] = computeWeighted(f, k, d);
  }
  for (const d of k.diseases.filter((x) => x.method === "MAX_OF")) {
    const parts = (d.maxOf ?? "").split(",").map((c) => map[c]).filter(Boolean);
    const top = parts.sort((a, b) => b.delta - a.delta)[0];
    if (top) map[d.code] = { ...top, code: d.code, name: d.name, bodyPart: d.bodyPart, citationIds: ids(d.citationIds), insight: top.insight?.replace(top.name, d.name) ?? null };
  }
  const list = k.diseases.map((d) => map[d.code]).filter(Boolean).sort((a, b) => b.delta - a.delta);
  list.forEach((d, i) => (d.rank = i + 1));

  // '내 수치 중 위험을 올린 원인' — 원인 → 연결된 질환
  const causeMap = new Map<string, CauseLink>();
  for (const d of list.filter((x) => x.code !== "CVD")) {
    for (const c of d.causes) {
      const key = c.code;
      const cur = causeMap.get(key) ?? { code: key, label: c.label, display: c.display, diseases: [], years: 0 };
      if (!cur.diseases.includes(d.code)) cur.diseases.push(d.code);
      cur.years += c.years;
      if (key === "sbp" && f.c.sbp != null) { cur.display = `수축기 혈압 ${f.c.sbp}`; cur.label = "수축기 혈압"; }
      causeMap.set(key, cur);
    }
  }
  const causes = [...causeMap.values()].sort((a, b) => b.diseases.length - a.diseases.length || b.years - a.years);
  const topDiseases = list.filter((x) => x.code !== "CVD" && x.delta > 0).slice(0, 3);
  return {
    list,
    causeGraph: {
      causes,
      topCause: causes[0] ?? null,
      diseases: topDiseases.map((d) => ({
        code: d.code, name: d.name, delta: d.delta, causeCount: d.causes.length,
        advice: d.causes.find((c) => c.reduction)?.advice ?? d.causes[0]?.advice ?? null,
      })),
    },
  };
}
