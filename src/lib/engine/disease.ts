/**
 * 질환별 위험나이 — 「생체나이·질환별 위험나이 산출 로직」 5~6단계
 *  RiskAge = CA + clip( Σ βi (xi − xi_ref) / β_age, −10, +10 ),  βi = ln(HRi)
 *  대사증후군: Z = Σ λk zk,  MetSAge = CA + clip( (Z − Z̄) / g, −10, +10 )
 *  관리 인사이트: 감소폭 = βi (xi − xi_target) / β_age  (제한 전 값)
 */
import { clip, indicatorValue, normFor, round1, roundHalf, type Facts } from "./facts";
import { levelOfYears } from "./bioAge";
import { setting, type Knowledge, type Level } from "./knowledge";

export interface DiseaseFactorResult {
  code: string; label: string; display: string; present: boolean;
  years: number; // 현재 기여 (세, + 는 위험을 올림)
  reduction: number | null; // 관리 시 감소폭 (세)
  maintainOnly: boolean; // 바꿀 수 없는 항목 → '목표 범위 유지'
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

function computeMets(f: Facts, k: Knowledge, d: Knowledge["diseases"][number]): DiseaseRisk {
  const g = setting<Record<string, number>>(k, "mets.g", { M: 0.15, F: 0.15 })[f.sex];
  const logSd = setting<Record<string, number>>(k, "mets.logTgSd", { M: 0.55, F: 0.5 })[f.sex];
  const CLIP = setting<number>(k, "disease.riskClip", 10);
  const factors: DiseaseFactorResult[] = [];
  let Z = 0;
  for (const df of k.diseaseFactors.filter((x) => x.diseaseCode === d.code)) {
    const x = indicatorValue(f, df.factorCode);
    const n = normFor(k, df.factorCode, f.sex, f.age);
    if (x == null || !n) continue;
    const dir = df.factorCode === "hdl" ? -1 : 1;
    const z = df.factorCode === "tg" ? (Math.log(x) - Math.log(n.mean)) / logSd : dir * (x - n.mean) / n.sd;
    const lam = df.loading ?? 0.2;
    Z += lam * z;
    const years = round1((lam * z) / g);
    factors.push({
      code: df.factorCode, label: df.label, display: displayOf(f, df.factorCode, df.label), present: years > 0, years,
      reduction: years > 0 ? years : null, maintainOnly: false, advice: df.advice, citationIds: ids(df.citationIds), provisional: df.provisional,
    });
  }
  const delta = roundHalf(clip(Z / g, -CLIP, CLIP));
  const mc = metsCriteria(f);
  return finish(f, d, factors, delta, { metsCriteria: mc.list, metsCount: mc.count });
}

function computeHR(f: Facts, k: Knowledge, d: Knowledge["diseases"][number]): DiseaseRisk {
  const CLIP = setting<number>(k, "disease.riskClip", 10);
  const bAge = d.betaAge!;
  const factors: DiseaseFactorResult[] = [];
  let sum = 0;
  for (const df of k.diseaseFactors.filter((x) => x.diseaseCode === d.code && (x.sex === "B" || x.sex === f.sex))) {
    const beta = Math.log(df.hr ?? 1);
    if (df.kind === "BINARY") {
      const present = f.flags.has(df.factorCode);
      const years = present ? beta / bAge : 0;
      sum += years;
      factors.push({
        code: df.factorCode, label: df.label, display: present ? (f.flagDetail[df.factorCode] ?? df.label) : df.label, present,
        years: round1(years), reduction: present && df.modifiable ? round1(years) : null, maintainOnly: present && !df.modifiable,
        advice: df.advice, citationIds: ids(df.citationIds), provisional: df.provisional,
      });
    } else {
      const x = indicatorValue(f, df.factorCode);
      if (x == null) continue;
      const unit = df.perUnit ?? 1;
      const years = (beta * (x - (df.refValue ?? 0)) / unit) / bAge;
      sum += years;
      const tgt = df.targetValue ?? df.refValue ?? x;
      const worse = unit > 0 ? x > tgt : x < tgt;
      factors.push({
        code: df.factorCode, label: df.label, display: displayOf(f, df.factorCode, df.label), present: years > 0,
        years: round1(years), reduction: worse ? round1((beta * (x - tgt) / unit) / bAge) : null, maintainOnly: false,
        advice: df.advice, citationIds: ids(df.citationIds), provisional: df.provisional,
      });
    }
  }
  return finish(f, d, factors, roundHalf(clip(sum, -CLIP, CLIP)));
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
    rr: Math.round(Math.exp((d.betaAge ?? 0.1) * delta) * 100) / 100,
    factors, causes, totalReduction, insight, bodyPart: d.bodyPart, citationIds: ids(d.citationIds),
    provisional: d.provisional || factors.some((x) => x.provisional), rank: 0, ...extra,
  };
}

export function computeDiseases(f: Facts, k: Knowledge): DiseaseResult {
  const map: Record<string, DiseaseRisk> = {};
  for (const d of k.diseases) {
    if (d.method === "METS_Z") map[d.code] = computeMets(f, k, d);
    else if (d.method === "HR") map[d.code] = computeHR(f, k, d);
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
      const key = c.code === "HTN_140" ? "sbp" : c.code; // 고혈압 플래그와 수축기 혈압은 같은 원인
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
