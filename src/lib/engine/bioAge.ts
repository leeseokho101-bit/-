/**
 * 생체나이 — 같은 성별·나이 평균에서 얼마나 벗어났는지를 표준정규분포로 나이로 환산
 *
 *  1) 지표 나이 (기초 임상 데이터)
 *     z = (내 값 − 같은 성별·나이 평균) ÷ 같은 성별·나이 표준편차      (중성지방·간수치는 로그 척도)
 *     지표 나이 차이 = 20 × (Φ(z) − 0.5)    → 평균 0세, z=+1 +6.8세, z=+2 +9.5세, 최대 ±10세
 *     높을수록 나쁜 지표는 높으면 +, 낮을수록 나쁜 지표(HDL·eGFR)는 낮으면 +
 *     복용약(혈압약 등)으로 보정하지 않고 측정값을 그대로 같은 나이 평균과 비교
 *  2) 영역(신체·혈관·간·신장) 나이 · 종합 생체나이
 *     = Σ(지표 나이 × 가중치) ÷ Σ 가중치, 최대 ±10세
 */
import { clip, indicatorValue, normFor, round1, roundHalf, type Facts } from "./facts";
import { setting, type Band, type Knowledge, type Level } from "./knowledge";

export interface IndicatorAge {
  code: string; name: string; subName: string | null; unit: string; domain: string;
  value: number | string; display: string;
  mean: number | null; // 같은 성별·나이 평균
  z: number | null;
  percentile: number | null; // 같은 성별·나이 100명 중 위치(나쁜 쪽으로 몇 %)
  delta: number; // 표시용 (0.5 단위)
  rawDelta: number;
  weight: number;
  inComposite: boolean;
  level: Level; levelLabel: string;
  bands: Band[]; bandIndex: number; markerPct: number; // 내 구간(▼) 표시
  provisional: boolean;
  note?: string;
}
export interface DomainAge {
  domain: string; name: string; age: number; delta: number; level: Level; levelLabel: string;
  raisedBy: { name: string; delta: number }[];
}
export interface BioAgeResult {
  chronoAge: number; bioAge: number; delta: number; level: Level; levelLabel: string;
  rank: number; // 같은 나이 100명 중 N번째 (1 = 가장 건강)
  domains: DomainAge[];
  indicators: IndicatorAge[];
  provisional: boolean;
}

export const DOMAIN_NAMES: Record<string, string> = { BODY: "신체", VASCULAR: "혈관", LIVER: "간", KIDNEY: "신장" };
/** 이 나이 이상 많으면 '위험', 0 초과~미만은 '주의' */
export const RISK_YEARS = 4;

export function levelOfYears(d: number): { level: Level; label: string } {
  if (d <= -0.5) return { level: "ok", label: "좋음" };
  if (d < 0.5) return { level: "mid", label: "보통" };
  if (d < RISK_YEARS) return { level: "warn", label: "주의" };
  return { level: "risk", label: "위험" };
}

function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}
/** 표준정규 누적분포 Φ */
export const phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

/** 표준정규분포 환산: z → 나이 차이 (최대 ±cap) */
export const zToYears = (z: number, cap = 10) => clip(2 * cap * (phi(z) - 0.5), -cap, cap);

/**
 * 한 지표의 '같은 성별·나이 평균 대비' z 와 나이 차이.
 * direction: +1 높을수록 나쁨, −1 낮을수록 나쁨. 질환 위험나이도 이 값을 그대로 씁니다.
 */
export function indicatorAge(f: Facts, k: Knowledge, code: string, direction = 1): { x: number; mean: number; z: number; years: number; provisional: boolean } | null {
  const x = indicatorValue(f, code);
  if (x == null || x <= 0) return null;
  const n = normFor(k, code, f.sex, f.age);
  if (!n) return null;
  const cap = setting<number>(k, "bio.capYears", 10);
  const zRaw = n.scale === "LOG" ? (Math.log(x) - Math.log(n.mean)) / Math.log(n.sd) : (x - n.mean) / n.sd;
  let z = direction * zRaw;
  // 저체중 보호: BMI 가 저체중이면 평균보다 낮아도 '젊다'고 보지 않고 떨어진 만큼 + 로 본다
  if (code === "bmi" && x < setting<number>(k, "bio.bmiUnderweight", 18.5)) z = Math.abs(zRaw);
  return { x, mean: n.mean, z, years: zToYears(z, cap), provisional: n.provisional };
}

function bandIndexOf(bands: Band[], x: number): number {
  for (let i = 0; i < bands.length; i++) if (bands[i].max === undefined || x <= bands[i].max!) return i;
  return bands.length - 1;
}

/** 가중평균 (가중치 합이 0이면 0) */
export function weightedMean(items: { years: number; weight: number }[]) {
  const sw = items.reduce((s, i) => s + i.weight, 0);
  return sw > 0 ? items.reduce((s, i) => s + i.years * i.weight, 0) / sw : 0;
}

export function computeBioAge(f: Facts, k: Knowledge): BioAgeResult {
  const cap = setting<number>(k, "bio.capYears", 10);
  const upYears = setting<Record<string, number>>(k, "bio.urineProteinYears", { NEG: -1, TRACE: 3, POS: 6 });
  let provisional = false;

  const rows: IndicatorAge[] = [];
  for (const ind of k.indicators) {
    const bands = Array.isArray(ind.bands) ? ind.bands : ind.bands[f.sex];
    if (ind.code === "urineProtein") {
      const v = f.c.urineProtein;
      if (!v) continue;
      const d = upYears[v] ?? 0;
      const idx = v === "NEG" ? 0 : v === "TRACE" ? 1 : 2;
      const lv = levelOfYears(d);
      rows.push({
        code: ind.code, name: ind.name, subName: ind.subName, unit: "", domain: ind.domain,
        value: v, display: { NEG: "음성", TRACE: "약양성", POS: "양성" }[v], mean: null, z: null, percentile: null,
        delta: d, rawDelta: d, weight: ind.weight, inComposite: ind.inComposite, level: lv.level, levelLabel: lv.label,
        bands, bandIndex: idx, markerPct: ((idx + 0.5) / bands.length) * 100, provisional: true, note: ind.note ?? undefined,
      });
      provisional = true;
      continue;
    }
    const a = indicatorAge(f, k, ind.code, ind.direction === -1 ? -1 : 1);
    if (!a) continue;
    const x = a.x;
    const idx = bandIndexOf(bands, x);
    // 내 구간 안에서의 위치 (첫·마지막 구간은 인접 구간 폭만큼 연장)
    const edges = bands.map((b) => b.max).filter((m): m is number => m !== undefined);
    const width = edges.length > 1 ? edges[1] - edges[0] : Math.max(1, Math.abs(edges[0] ?? x) * 0.25);
    const lo = idx === 0 ? (edges[0] ?? x) - width : edges[idx - 1];
    const hi = bands[idx].max ?? (edges[edges.length - 1] ?? x) + width;
    const within = hi > lo ? clip((x - lo) / (hi - lo), 0.08, 0.92) : 0.5;
    const delta = roundHalf(a.years);
    const lv = levelOfYears(delta);
    rows.push({
      code: ind.code, name: ind.name, subName: ind.subName, unit: ind.unit, domain: ind.domain,
      value: x, display: String(x), mean: Math.round(a.mean * 10) / 10, z: Math.round(a.z * 100) / 100, percentile: Math.round(phi(a.z) * 100),
      delta, rawDelta: a.years, weight: ind.weight, inComposite: ind.inComposite, level: lv.level, levelLabel: lv.label,
      bands, bandIndex: idx, markerPct: ((idx + within) / bands.length) * 100, provisional: a.provisional, note: ind.note ?? undefined,
    });
    provisional ||= a.provisional;
  }

  const combine = (list: IndicatorAge[]) => clip(weightedMean(list.filter((r) => r.inComposite).map((r) => ({ years: r.rawDelta, weight: r.weight }))), -cap, cap);

  const domains: DomainAge[] = Object.keys(DOMAIN_NAMES).map((d) => {
    const list = rows.filter((r) => r.domain === d);
    const delta = list.length ? roundHalf(combine(list)) : 0;
    const lv = levelOfYears(delta);
    return {
      domain: d, name: DOMAIN_NAMES[d], age: round1(f.age + delta), delta, level: lv.level, levelLabel: lv.label,
      raisedBy: list.filter((r) => r.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 2).map((r) => ({ name: r.name, delta: r.delta })),
    };
  });

  const delta = round1(combine(rows));
  const lv = levelOfYears(delta);
  // 종합 나이 차이를 다시 백분위로: 차이 = 20(p − 0.5) → p = 0.5 + 차이/20
  const rank = clip(Math.round((0.5 + delta / (2 * cap)) * 100), 1, 100);
  return { chronoAge: f.age, bioAge: round1(f.age + delta), delta, level: lv.level, levelLabel: lv.label, rank, domains, indicators: rows, provisional };
}
