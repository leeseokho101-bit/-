/**
 * 생체나이 (Klemera-Doubal 방식) — 「생체나이·질환별 위험나이 산출 로직」 1~4단계
 *  Δi = di · (xi − μi(연령,성별)) / |bi|,  −5 ≤ Δi ≤ +5
 *  wi = (bi / si)²
 *  BA = CA + clip( Σ wi Δi / (Σ wi + 1/s_BA²), −10, +10 )
 */
import { clip, indicatorValue, normFor, round1, roundHalf, type Facts } from "./facts";
import { setting, type Band, type Knowledge, type Level } from "./knowledge";

export interface IndicatorAge {
  code: string; name: string; subName: string | null; unit: string; domain: string;
  value: number | string; display: string;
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

export function levelOfYears(d: number): { level: Level; label: string } {
  if (d < 0) return { level: "ok", label: "좋음" };
  if (d === 0) return { level: "mid", label: "보통" };
  if (d < 2) return { level: "warn", label: "주의" };
  return { level: "risk", label: "위험" };
}

function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}
const phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

function bandIndexOf(bands: Band[], x: number): number {
  for (let i = 0; i < bands.length; i++) if (bands[i].max === undefined || x <= bands[i].max!) return i;
  return bands.length - 1;
}

export function computeBioAge(f: Facts, k: Knowledge): BioAgeResult {
  const CLIP_I = setting<number>(k, "kdm.indicatorClip", 5);
  const CLIP_C = setting<number>(k, "kdm.compositeClip", 10);
  const sBA = setting<Record<string, number>>(k, "kdm.sBA", { M: 8, F: 8 })[f.sex];
  const [bLo, bHi] = setting<[number, number]>(k, "kdm.bmiNormalBand", [18.5, 22.9]);
  const bmiYears = setting<number>(k, "kdm.bmiYearsPerUnit", 0.6);
  const upYears = setting<Record<string, number>>(k, "kdm.urineProteinYears", { NEG: 0, TRACE: 1, POS: 3 });
  const upWeight = setting<number>(k, "kdm.urineProteinWeight", 0.002);
  let provisional = !!k.settings["kdm.sBA"]?.provisional;

  const rows: IndicatorAge[] = [];
  for (const ind of k.indicators) {
    const bands = Array.isArray(ind.bands) ? ind.bands : ind.bands[f.sex];
    if (ind.code === "urineProtein") {
      const v = f.c.urineProtein;
      if (!v) continue;
      const raw = upYears[v] ?? 0;
      const d = v === "NEG" ? -1 : raw; // 음성은 '좋음'으로 표시 (결과지 시안)
      const idx = v === "NEG" ? 0 : v === "TRACE" ? 1 : 2;
      const lv = levelOfYears(d);
      rows.push({
        code: ind.code, name: ind.name, subName: ind.subName, unit: "", domain: ind.domain,
        value: v, display: { NEG: "음성", TRACE: "약양성", POS: "양성" }[v], delta: d, rawDelta: raw, weight: upWeight,
        inComposite: ind.inComposite, level: lv.level, levelLabel: lv.label, bands, bandIndex: idx,
        markerPct: ((idx + 0.5) / bands.length) * 100, provisional: true, note: ind.note ?? undefined,
      });
      provisional = true;
      continue;
    }
    const x = indicatorValue(f, ind.code);
    if (x == null) continue;
    const n = normFor(k, ind.code, f.sex, f.age);
    if (!n) continue;
    let raw: number;
    if (ind.code === "bmi") {
      // 18.5~22.9 는 0세, 벗어난 쪽만 가산 (저체중도 감점)
      raw = x < bLo ? (bLo - x) / bmiYears : x > bHi ? (x - bHi) / bmiYears : 0;
    } else {
      const b = Math.abs(n.slope) || 1e-6;
      raw = (ind.direction || 1) * (x - n.mean) / b;
    }
    raw = clip(raw, -CLIP_I, CLIP_I);
    const delta = roundHalf(raw);
    const weight = Math.pow(n.slope / n.residualSd, 2);
    const excludeMaleLdl = ind.code === "ldl" && f.sex === "M";
    const idx = bandIndexOf(bands, x);
    // 내 구간 안에서의 위치 (첫·마지막 구간은 인접 구간 폭만큼 연장해 위치를 잡음)
    const edges = bands.map((b) => b.max).filter((m): m is number => m !== undefined);
    const width = edges.length > 1 ? edges[1] - edges[0] : Math.max(1, Math.abs(edges[0] ?? x) * 0.25);
    const lo = idx === 0 ? (edges[0] ?? x) - width : edges[idx - 1];
    const hi = bands[idx].max ?? (edges[edges.length - 1] ?? x) + width;
    const within = hi > lo ? clip((x - lo) / (hi - lo), 0.08, 0.92) : 0.5;
    const lv = levelOfYears(delta);
    rows.push({
      code: ind.code, name: ind.name, subName: ind.subName, unit: ind.unit, domain: ind.domain,
      value: x, display: String(x), delta, rawDelta: raw, weight,
      inComposite: ind.inComposite && !excludeMaleLdl, level: lv.level, levelLabel: lv.label,
      bands, bandIndex: idx, markerPct: ((idx + within) / bands.length) * 100, provisional: n.provisional,
      note: excludeMaleLdl ? "남성은 종합 산출에서 제외하고 표시만" : ind.note ?? undefined,
    });
    provisional ||= n.provisional;
  }

  const combine = (list: IndicatorAge[]) => {
    const use = list.filter((r) => r.inComposite);
    const sw = use.reduce((s, r) => s + r.weight, 0);
    const swd = use.reduce((s, r) => s + r.weight * r.rawDelta, 0);
    return clip(swd / (sw + 1 / (sBA * sBA)), -CLIP_C, CLIP_C);
  };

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
  const lv = levelOfYears(delta > -0.25 && delta < 0.25 ? 0 : delta);
  const rankSd = setting<number>(k, "kdm.rankSd", 3);
  const rank = clip(Math.round(phi(delta / rankSd) * 100), 1, 100);
  return { chronoAge: f.age, bioAge: round1(f.age + delta), delta, level: lv.level, levelLabel: lv.label, rank, domains, indicators: rows, provisional };
}
