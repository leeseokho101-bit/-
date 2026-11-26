/** 입력 → 나이·BMI·위험요인 플래그. 모든 모듈이 공유합니다. */
import type { AnalysisInput, CheckupInput, QuestionnaireAnswers, Sex } from "../types";
import { setting, type Knowledge } from "./knowledge";

export interface ResolvedMedication {
  name: string;
  productCode?: string | null;
  classIds: string[];
  classLabel: string; // 예: "혈압약 · 칼슘채널차단제"
  ingredient: string; // 대표 성분명(한글 제품명에서 추출)
  route?: string | null;
  durationMonths?: number | null;
}

export interface Facts {
  name: string;
  sex: Sex;
  age: number; // 검진일 기준 만 나이 (소수 1자리)
  ageYears: number; // 정수 만 나이
  birthDate: string;
  examDate: string;
  c: CheckupInput;
  a: QuestionnaireAnswers;
  bmi: number | null;
  whr: number | null;
  alcoholGPerWeek: number;
  flags: Set<string>;
  flagDetail: Record<string, string>;
  meds: ResolvedMedication[];
  medClassIds: Set<string>;
}

const ANTIHTN = ["ACEI", "ARB", "CCB", "BB", "THIAZIDE", "LOOP", "K_SPARING", "ANTIHTN_OTHER", "DIURETIC_OTHER"];
const ANTIDM = ["METFORMIN", "SU", "DPP4", "SGLT2", "GLP1", "INSULIN", "TZD", "AGI", "DM_OTHER"];
const LIPID = ["STATIN", "FIBRATE", "BAS", "NIACIN", "LIPID_OTHER"];
export const MED_GROUPS = { ANTIHTN, ANTIDM, LIPID };

export function ageAt(birth: string, at: string): number {
  const b = new Date(birth), d = new Date(at);
  let y = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) y--;
  return y;
}

export function buildFacts(input: AnalysisInput & { meds: ResolvedMedication[] }, k: Knowledge): Facts {
  const { person, checkup: c, answers: a } = input;
  const sex = person.sex;
  const ageYears = ageAt(person.birthDate, c.examDate);
  const age = ageYears;
  const bmi = c.height && c.weight ? +(c.weight / Math.pow(c.height / 100, 2)).toFixed(1) : null;
  const whr = c.waist && c.hip ? +(c.waist / c.hip).toFixed(2) : null;
  const medClassIds = new Set(input.meds.flatMap((m) => m.classIds));
  const onAny = (ids: string[]) => ids.some((i) => medClassIds.has(i));

  const flags = new Set<string>();
  const detail: Record<string, string> = {};
  const add = (code: string, why: string) => { flags.add(code); detail[code] = why; };

  // 흡연
  if (a.smoking === "CURRENT") {
    add("SMOKING_CURRENT", `현재 흡연${a.cigarettesPerDay ? ` 하루 ${a.cigarettesPerDay}개비` : ""}`);
    if ((a.cigarettesPerDay ?? 0) > 20) add("SMOKING_HEAVY", `하루 ${a.cigarettesPerDay}개비`);
  }
  // 음주: 소주 1잔 ≈ 알코올 7 g
  const perWeek = a.drinksPerWeek ?? 0, perOcc = a.drinksPerOccasion ?? 0;
  const alcoholGPerWeek = Math.round(perWeek * perOcc * 7);
  if (perWeek > 0) add("ALCOHOL_ANY", `주 ${perWeek}회`);
  const binge = sex === "M" ? 7 : 5; // 고위험음주: 1회 남 7잔·여 5잔 이상, 주 2회 이상
  if ((perOcc >= binge && perWeek >= 2) || alcoholGPerWeek > 168) add("ALCOHOL_HEAVY", `주 ${perWeek}회 · 1회 ${perOcc}잔`);
  if (alcoholGPerWeek > 168) add("ALCOHOL_GT168", `주 알코올 약 ${alcoholGPerWeek} g`);
  if (perWeek > 0 && (a.alcoholFlush === "ALWAYS" || a.alcoholFlush === "SOMETIMES")) add("FLUSHING_DRINKER", "음주 시 안면홍조");
  // 활동
  if ((a.activityMinutesPerWeek ?? 0) < 150) add("INACTIVE", `중강도 활동 주 ${a.activityMinutesPerWeek ?? 0}분`);
  // 체형
  if (bmi != null && bmi >= 25) add("OBESITY_BMI25", `BMI ${bmi}`);
  if (bmi != null && bmi >= 30) add("OBESITY_BMI30", `BMI ${bmi}`);
  const waistCut = sex === "M" ? 90 : 85;
  if (c.waist != null && c.waist >= waistCut) add("ABD_OBESITY", `허리 ${c.waist}cm`);
  if (sex === "F" && bmi != null && bmi >= 30 && (a.menopause || ageYears >= 50)) add("POSTMENO_OBESITY", `폐경 후 BMI ${bmi}`);
  // 혈당·혈압·지질
  const dmMed = onAny(ANTIDM);
  if (a.dxDiabetes || dmMed || (c.fbg ?? 0) >= 126) {
    const why = dmMed ? "당뇨약 복용" : a.dxDiabetes ? "당뇨 진단" : `공복혈당 ${c.fbg}`;
    add("DIABETES", why); add("FBG_126", why);
  }
  if ((c.fbg ?? 0) >= 140) add("FBG_140", `공복혈당 ${c.fbg}`);
  const htnMed = onAny(ANTIHTN);
  if ((c.sbp ?? 0) >= 140 || a.dxHypertension || htnMed) add("HTN_140", (c.sbp ?? 0) >= 140 ? `수축기 ${c.sbp}` : htnMed ? "혈압약 복용" : "고혈압 진단");
  if ((c.ldl ?? 0) > 116) add("LDL_GT116", `LDL ${c.ldl}`);
  if ((c.tg ?? 0) >= 150) add("TG_HIGH", `중성지방 ${c.tg}`);
  const ggtCut = setting<Record<Sex, number>>(k, "cancer.ggtHigh", { M: 77, F: 35 })[sex];
  if ((c.ggt ?? 0) >= ggtCut) add("GGT_HIGH", `감마GTP ${c.ggt}`);
  if (c.hemoglobin != null && c.hemoglobin < (sex === "M" ? 13 : 12)) add("LOW_HB", `혈색소 ${c.hemoglobin}`);
  // 간염·병력
  if (c.hbsag === "POS" || a.hbvCarrier === "YES") add("HBSAG_POS", "B형간염 보유");
  if (c.hcvAb === "POS" || a.dxHepatitisC) add("HCV_POS", "C형간염");
  if ((c.hbsag == null || c.hbsag === "UNKNOWN") && (a.hbvCarrier == null || a.hbvCarrier === "UNKNOWN")) add("HEPATITIS_UNKNOWN", "간염 검사 결과 없음");
  if (a.liverDisease) add("LIVER_DISEASE", "간경변·지방간 진단");
  if (a.hpylori === "UNTREATED") add("HPYLORI_UNTREATED", "헬리코박터 감염(미치료)");
  if (a.hpylori === "TREATED") add("HPYLORI_TREATED", "헬리코박터 제균 완료");
  if (a.atrophicGastritis) add("ATROPHIC", "위축성위염·장상피화생");
  if (a.colonPolyp) add("POLYP", "대장 용종 이력");
  // 식습관
  if (a.saltyFood) add("SALTY", "짠 음식 자주");
  if (a.charredFood) add("CHARRED", "탄 음식 자주");
  if (a.processedMeat) add("PROCESSED_MEAT", "가공육 자주");
  if (a.redMeat) add("RED_MEAT", "적색육 자주");
  if (a.lowFiber) add("LOW_FIBER", "섬유질 부족");
  // 가족력
  for (const f of a.familyCancer ?? []) if (f !== "OTHER") add(`FHX_${f}`, "가족력");
  // 여성력
  if (sex === "F") {
    if (a.menarcheAge != null && a.menarcheAge < 12) add("MENARCHE_EARLY", `초경 ${a.menarcheAge}세`);
    if (a.menopause && (a.menopauseAge ?? 0) >= 55) add("MENOPAUSE_LATE", `폐경 ${a.menopauseAge}세`);
    if (a.firstBirthAge === null || (a.firstBirthAge ?? 0) >= 30) add("NULLIPAROUS_LATE", a.firstBirthAge === null ? "출산 경험 없음" : `첫 출산 ${a.firstBirthAge}세`);
    if (a.firstBirthAge != null && a.breastfed === false) add("NO_BREASTFEED", "모유수유 안 함");
    if (a.hrt === "GE5") add("HRT_5Y", "호르몬제 5년 이상");
  }
  if (a.gout) add("GOUT", "통풍");

  return {
    name: person.name, sex, age, ageYears, birthDate: person.birthDate, examDate: c.examDate, c, a, bmi, whr,
    alcoholGPerWeek, flags, flagDetail: detail, meds: input.meds, medClassIds,
  };
}

/** 지표 값 꺼내기 (bmi 는 계산값) */
export function indicatorValue(f: Facts, code: string): number | null {
  if (code === "bmi") return f.bmi;
  const v = (f.c as unknown as Record<string, unknown>)[code];
  return typeof v === "number" ? v : null;
}

/**
 * 같은 성별·나이의 평균·표준편차. 5세 구간 중앙 나이(20~24세 → 22세 …) 사이를 선형 보간해
 * 실제 나이 그대로(예: 40세)의 값을 돌려줍니다. 범위 밖은 끝 구간 값.
 */
export function normFor(k: Knowledge, code: string, sex: Sex, age: number) {
  const rows = k.norms.filter((n) => n.indicatorCode === code && n.sex === sex).sort((a, b) => a.ageFrom - b.ageFrom);
  if (!rows.length) return undefined;
  const mid = (n: (typeof rows)[number]) => n.ageFrom + 2;
  if (age <= mid(rows[0])) return rows[0];
  if (age >= mid(rows[rows.length - 1])) return rows[rows.length - 1];
  const i = rows.findIndex((n, j) => j < rows.length - 1 && age >= mid(n) && age <= mid(rows[j + 1]));
  const lo = rows[i], hi = rows[i + 1];
  const t = (age - mid(lo)) / (mid(hi) - mid(lo));
  return { ...lo, mean: lo.mean + (hi.mean - lo.mean) * t, sd: lo.sd + (hi.sd - lo.sd) * t, provisional: lo.provisional || hi.provisional };
}

export const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const round1 = (x: number) => Math.round(x * 10) / 10;
export const roundHalf = (x: number) => Math.round(x * 2) / 2;
