/**
 * 암 위험도 — 「국가검진 기반 암 위험도 예측 설계안」
 *  - 남: 폐·간·위·대장·식도·췌장(A) / 신장·방광(B)   여: 유방·대장·위·간·췌장(A) / 폐·자궁내막(B)
 *  - A 등급만 상대위험(같은 성·연령 평균 = 1.0)과 5단계로 표시, B 등급은 생활습관 안내만
 *  - 같은 계열 위험요인(흡연·음주·비만·혈당·헬리코박터)은 한 암 안에서 가장 큰 값 하나만 곱함
 */
import { setting, type Knowledge, type Level } from "./knowledge";
import type { Facts } from "./facts";

export interface CancerFactorHit { code: string; label: string; rr: number; citationIds: string[]; provisional: boolean; note: string | null }
export interface CancerRisk {
  code: string; name: string; grade: "A" | "B"; rr: number | null; level: Level; levelLabel: string; period: string | null;
  present: CancerFactorHit[]; absent: { code: string; label: string }[];
  citationIds: string[]; provisional: boolean;
  symptoms: string | null; lowerTips: string | null; foods: string | null; screening: string | null; icon: string | null;
}
export interface HabitImpact { group: string; label: string; icon: string; cancers: { code: string; name: string; level: Level }[] }
export interface ScreeningRow { code: string; name: string; baseFrom: number; baseTo?: number; baseLabel: string; highLabel: string | null; high: boolean }
export interface CancerResult {
  eligible: boolean; message: string | null;
  list: CancerRisk[]; // A 등급, 위험 순
  lifestyleOnly: CancerRisk[]; // B 등급
  focus: CancerRisk[]; // 특히 주의할 암 (최대 3)
  habitImpacts: HabitImpact[];
  sharedFactors: { group: string; label: string; cancers: string[] }[];
  jointActions: { title: string; cancers: string[] }[];
  screening: ScreeningRow[];
  citationIds: string[];
}

const ids = (s: string | null) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);

// 위험요인 → 생활습관 계열 (4쪽 '어떤 습관이 어떤 암에')
export const FACTOR_GROUP: Record<string, { group: string; label: string; icon: string; action?: string }> = {
  SMOKING_CURRENT: { group: "SMOKING", label: "흡연", icon: "smoke", action: "담배 끊기" },
  SMOKING_HEAVY: { group: "SMOKING", label: "흡연", icon: "smoke", action: "담배 끊기" },
  ALCOHOL_HEAVY: { group: "ALCOHOL", label: "음주", icon: "glass", action: "술은 주 1회 이하" },
  ALCOHOL_ANY: { group: "ALCOHOL", label: "음주", icon: "glass", action: "술은 주 1회 이하" },
  FLUSHING_DRINKER: { group: "ALCOHOL", label: "음주", icon: "glass", action: "술은 주 1회 이하" },
  OBESITY_BMI25: { group: "OBESITY", label: "비만", icon: "scale", action: "허리 2cm 줄이기" },
  OBESITY_BMI30: { group: "OBESITY", label: "비만", icon: "scale", action: "허리 2cm 줄이기" },
  ABD_OBESITY: { group: "OBESITY", label: "비만", icon: "scale", action: "허리 2cm 줄이기" },
  POSTMENO_OBESITY: { group: "OBESITY", label: "비만", icon: "scale", action: "허리 2cm 줄이기" },
  INACTIVE: { group: "INACTIVE", label: "운동 부족", icon: "walk", action: "하루 30분 빠르게 걷기" },
  FBG_126: { group: "GLUCOSE", label: "당뇨", icon: "drop", action: "혈당 관리" },
  FBG_140: { group: "GLUCOSE", label: "당뇨", icon: "drop", action: "혈당 관리" },
  SALTY: { group: "SALTY", label: "짠 음식", icon: "salt", action: "국물 남기기" },
  CHARRED: { group: "CHARRED", label: "탄 음식", icon: "fire", action: "탄 음식 피하기" },
  PROCESSED_MEAT: { group: "PROCESSED", label: "가공육", icon: "meat", action: "가공육 줄이기" },
};

function prefixGroup(code: string) {
  const p = code.split("_")[0];
  return ["SMOKING", "ALCOHOL", "OBESITY", "FBG", "HPYLORI"].includes(p) ? p : code;
}

function levelOf(k: Knowledge, rr: number): { level: Level; label: string } {
  const levels = setting<{ max?: number; label: string; level: Level }[]>(k, "cancer.levels", []);
  for (const l of levels) if (l.max === undefined || rr < l.max) return { level: l.level, label: l.label };
  return { level: "risk", label: "높음" };
}

export function computeCancer(f: Facts, k: Knowledge): CancerResult {
  const minAge = setting<number>(k, "cancer.minAge", 40);
  const empty: CancerResult = { eligible: false, message: null, list: [], lifestyleOnly: [], focus: [], habitImpacts: [], sharedFactors: [], jointActions: [], screening: [], citationIds: [] };
  if (f.age < minAge) return { ...empty, message: `암 위험도는 ${minAge}세 이상을 대상으로 합니다. (근거 연구 대부분이 ${minAge}세 이상 코호트)` };

  const rfLabel = (code: string) => k.riskFactors.find((r) => r.code === code)?.shortLabel ?? k.riskFactors.find((r) => r.code === code)?.label ?? code;
  const all: CancerRisk[] = [];
  for (const c of k.cancers) {
    const grade = (f.sex === "M" ? c.gradeM : c.gradeF) as "A" | "B" | "X" | null;
    if (!grade || grade === "X") continue;
    const facs = k.cancerFactors.filter((x) => x.cancerCode === c.code && (x.sex === "B" || x.sex === f.sex));
    const best = new Map<string, (typeof facs)[number]>();
    for (const x of facs.filter((x) => f.flags.has(x.factorCode))) {
      const g = prefixGroup(x.factorCode);
      if (!best.has(g) || best.get(g)!.rr < x.rr) best.set(g, x);
    }
    const present = [...best.values()].sort((a, b) => b.rr - a.rr).map((x) => ({
      code: x.factorCode, label: rfLabel(x.factorCode), rr: x.rr, citationIds: ids(x.citationIds), provisional: x.provisional, note: x.note,
    }));
    const presentGroups = new Set(present.map((p) => prefixGroup(p.code)));
    const absent = [...new Map(facs.filter((x) => !presentGroups.has(prefixGroup(x.factorCode))).map((x) => [prefixGroup(x.factorCode), { code: x.factorCode, label: rfLabel(x.factorCode) }])).values()];
    const rr = grade === "A" ? Math.round((present.reduce((p, x) => p * x.rr, 1) / (c.popMeanRR || 1)) * 10) / 10 : null;
    const lv = rr != null ? levelOf(k, rr) : { level: "mid" as Level, label: "생활습관 안내" };
    const cit = [...new Set([...ids(c.citationIds), ...present.flatMap((p) => p.citationIds)])];
    all.push({
      code: c.code, name: c.name, grade, rr, level: lv.level, levelLabel: lv.label, period: c.period, present, absent,
      citationIds: cit, provisional: present.some((p) => p.provisional) || !!k.settings["cancer.levels"]?.provisional,
      symptoms: c.symptoms, lowerTips: c.lowerTips, foods: c.foods, screening: c.screening, icon: c.icon,
    });
  }
  const list = all.filter((c) => c.grade === "A").sort((a, b) => (b.rr ?? 0) - (a.rr ?? 0));
  const lifestyleOnly = all.filter((c) => c.grade === "B");
  let focus = list.filter((c) => (c.rr ?? 0) >= 2).slice(0, 3);
  if (!focus.length) focus = list.filter((c) => (c.rr ?? 0) > 1.2).slice(0, 3);

  // 습관 → 영향받는 암
  const impacts = new Map<string, HabitImpact>();
  for (const c of list) for (const p of c.present) {
    const g = FACTOR_GROUP[p.code];
    if (!g) continue;
    const cur = impacts.get(g.group) ?? { group: g.group, label: g.label, icon: g.icon, cancers: [] };
    if (!cur.cancers.some((x) => x.code === c.code)) cur.cancers.push({ code: c.code, name: c.name, level: c.level });
    impacts.set(g.group, cur);
  }
  const habitImpacts = [...impacts.values()].sort((a, b) => b.cancers.length - a.cancers.length);

  // 주의할 암들이 함께 가진 요인 (벤 다이어그램)
  const shared = new Map<string, { group: string; label: string; cancers: string[] }>();
  for (const c of focus) for (const p of c.present) {
    const g = FACTOR_GROUP[p.code] ?? { group: p.code, label: p.label, icon: "" };
    const cur = shared.get(g.group) ?? { group: g.group, label: g.label, cancers: [] };
    if (!cur.cancers.includes(c.code)) cur.cancers.push(c.code);
    shared.set(g.group, cur);
  }
  const sharedFactors = [...shared.values()].sort((a, b) => b.cancers.length - a.cancers.length);
  const jointActions = sharedFactors
    .map((s) => ({ title: Object.values(FACTOR_GROUP).find((g) => g.group === s.group)?.action, cancers: s.cancers }))
    .filter((a): a is { title: string; cancers: string[] } => !!a.title)
    .slice(0, 4);

  const focusCodes = new Set(focus.map((c) => c.code));
  const screening: ScreeningRow[] = k.cancers
    .filter((c) => c.screeningRule && all.some((a) => a.code === c.code))
    .filter((c) => c.code !== "LUNG" || f.flags.has("SMOKING_CURRENT") || focusCodes.has("LUNG"))
    .filter((c) => c.code !== "LIVER" || f.flags.has("HBSAG_POS") || f.flags.has("HCV_POS") || f.flags.has("LIVER_DISEASE"))
    .map((c) => ({
      code: c.code, name: c.screening ?? c.name, baseFrom: c.screeningRule.base.from, baseTo: c.screeningRule.base.to,
      baseLabel: c.screeningRule.base.label, highLabel: c.screeningRule.high?.label ?? null, high: focusCodes.has(c.code),
    }));

  const citationIds = [...new Set(list.concat(lifestyleOnly).flatMap((c) => c.citationIds))];
  return { eligible: true, message: null, list, lifestyleOnly, focus, habitImpacts, sharedFactors, jointActions, screening, citationIds };
}
