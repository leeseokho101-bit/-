import { describe, expect, it } from "vitest";
import { analyze } from "./index";
import { buildFacts, type ResolvedMedication } from "./facts";
import { computeBioAge } from "./bioAge";
import { computeDiseases } from "./disease";
import { testKnowledge } from "./testKnowledge";
import type { AnalysisInput } from "../types";

const k = testKnowledge();

const med = (ingredient: string, classIds: string[], months = 36): ResolvedMedication =>
  ({ name: ingredient, ingredient, classIds, classLabel: "", route: "경구", durationMonths: months });

function input(over: Partial<AnalysisInput["checkup"]> = {}, answers: Partial<AnalysisInput["answers"]> = {}, meds: ResolvedMedication[] = []) {
  return {
    person: { name: "테스트", sex: "M" as const, birthDate: "1980-03-14" },
    checkup: { examDate: "2026-11-10", height: 172, weight: 77.2, waist: 92, sbp: 148, dbp: 92, fbg: 118, tg: 230, hdl: 37, ldl: 128, ast: 32, alt: 41, ggt: 72, creatinine: 1.0, egfr: 88, urineProtein: "NEG" as const, ...over },
    answers: { smoking: "NEVER" as const, activityMinutesPerWeek: 300, ...answers },
    medications: [], costs: [], meds,
  };
}
const healthy = () => input(
  { height: 172, weight: 63, waist: 80, sbp: 112, dbp: 72, fbg: 88, tg: 90, hdl: 62, ldl: 95, ast: 20, alt: 18, ggt: 20, creatinine: 0.9, egfr: 100 },
  { smoking: "NEVER", activityMinutesPerWeek: 300, drinksPerWeek: 0 },
);

describe("치매 위험나이 (문서 예시)", () => {
  it("수축기 148 · LDL 128 · 당뇨 복약 → +7.2세, 관리 시 −3.4세", () => {
    const f = buildFacts(input({}, {}, [med("메트포르민", ["METFORMIN"])]), k);
    const dem = computeDiseases(f, k).list.find((d) => d.code === "DEMENTIA")!;
    const sum = dem.factors.reduce((s, x) => s + x.years, 0);
    expect(sum).toBeCloseTo(7.2, 1);
    expect(dem.factors.find((x) => x.code === "DIABETES")!.maintainOnly).toBe(true);
    expect(dem.totalReduction).toBeCloseTo(3.4, 1);
  });
  it("위험요인이 모두 없으면 치매 나이 = 실제 나이", () => {
    const f = buildFacts(healthy(), k);
    expect(computeDiseases(f, k).list.find((d) => d.code === "DEMENTIA")!.delta).toBe(0);
  });
});

describe("생체나이 KDM", () => {
  it("지표별 ±5세, 종합 ±10세로 제한", () => {
    const f = buildFacts(input({ sbp: 220, tg: 900, ggt: 400 }), k);
    const b = computeBioAge(f, k);
    for (const i of b.indicators) expect(Math.abs(i.rawDelta)).toBeLessThanOrEqual(5);
    expect(Math.abs(b.delta)).toBeLessThanOrEqual(10);
  });
  it("BMI 18.5~22.9 는 0세", () => {
    const f = buildFacts(input({ weight: 62 }), k); // BMI 21.0
    expect(computeBioAge(f, k).indicators.find((i) => i.code === "bmi")!.delta).toBe(0);
  });
  it("남성 LDL 은 종합 산출에서 제외", () => {
    const f = buildFacts(input(), k);
    expect(computeBioAge(f, k).indicators.find((i) => i.code === "ldl")!.inComposite).toBe(false);
  });
  it("건강하면 생체나이가 실제 나이 이하", () => {
    const r = analyze(healthy(), k);
    expect(r.bio.delta).toBeLessThanOrEqual(0);
  });
});

describe("1쪽 — 가장 먼저 챙길 3가지", () => {
  it("위험 항목이 없으면 중요 순위로 3개", () => {
    const r = analyze(healthy(), k);
    expect(r.priorities.allHealthy).toBe(true);
    expect(r.priorities.top.map((t) => t.kind)).toEqual(["IMPORTANCE", "IMPORTANCE", "IMPORTANCE"]);
  });
  it("위험 항목은 점수 순, 같은 종류는 최대 2개", () => {
    const r = analyze(input({}, { smoking: "CURRENT", cigarettesPerDay: 15, drinksPerWeek: 3, drinksPerOccasion: 7, activityMinutesPerWeek: 30 }, [med("암로디핀", ["CCB"])]), k);
    const scores = r.priorities.top.map((t) => t.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    const kinds = r.priorities.top.map((t) => t.kind);
    for (const kind of new Set(kinds)) expect(kinds.filter((x) => x === kind).length).toBeLessThanOrEqual(2);
  });
  it("습관은 해당 위험요인이 있을 때만 (흡연 없으면 '담배 끊기' 없음)", () => {
    const r = analyze(input({}, { smoking: "NEVER" }), k);
    expect(r.priorities.habits.some((h) => h.id === "H-QUIT")).toBe(false);
  });
});

describe("암 위험", () => {
  it("40세 미만은 대상 아님", () => {
    const r = analyze({ ...input(), person: { name: "a", sex: "M", birthDate: "1995-01-01" } }, k);
    expect(r.cancer.eligible).toBe(false);
  });
  it("같은 계열 요인은 큰 값 하나만 (흡연)", () => {
    const r = analyze(input({}, { smoking: "CURRENT", cigarettesPerDay: 30 }), k);
    const lung = r.cancer.list.find((c) => c.code === "LUNG")!;
    expect(lung.present.filter((p) => p.code.startsWith("SMOKING")).length).toBe(1);
    expect(lung.rr).toBeCloseTo(4.0, 1);
  });
  it("모든 A 등급 암은 근거 문헌을 가짐", () => {
    const r = analyze(input({}, { smoking: "CURRENT" }), k);
    for (const c of r.cancer.list) expect(c.citationIds.length).toBeGreaterThan(0);
  });
  it("여성은 유방암, 남성은 식도암", () => {
    const f = analyze({ ...input(), person: { name: "b", sex: "F", birthDate: "1975-01-01" } }, k);
    expect(f.cancer.list.some((c) => c.code === "BREAST")).toBe(true);
    expect(f.cancer.list.some((c) => c.code === "ESOPHAGUS")).toBe(false);
  });
});

describe("약물 → 영양소 (근거 확실한 것만)", () => {
  it("메트포르민·PPI → 비타민 B12 (A·B 등급), 암로디핀은 소모 영양소 없음", () => {
    const r = analyze(input({}, {}, [med("암로디핀", ["CCB"]), med("메트포르민", ["METFORMIN"]), med("판토프라졸", ["PPI"])]), k);
    const b12 = r.drugs.nutrients.find((n) => n.code === "VIT_B12")!;
    expect(b12.sources.map((s) => s.label).sort()).toEqual(["메트포르민", "판토프라졸"]);
    expect(r.drugs.meds.find((m) => m.ingredient === "암로디핀")!.hasDepletion).toBe(false);
  });
  it("C 등급(추천엔진사용 N)은 쓰지 않음 — P-CAB", () => {
    const r = analyze(input({ tg: 100 }, {}, [med("테고프라잔", ["PCAB"])]), k);
    expect(r.drugs.nutrients.length).toBe(0);
  });
  it("복용 기간이 조건보다 짧으면 제외 (PPI 마그네슘: 1년 이상)", () => {
    const r = analyze(input({ tg: 100 }, {}, [med("판토프라졸", ["PPI"], 6)]), k);
    expect(r.drugs.nutrients.some((n) => n.code === "MG")).toBe(false);
  });
});

describe("체형·식단 (문서 예시)", () => {
  it("172cm 남성 복합비만형 → 1,650 kcal, 77.2kg 의 5% 감량 = 73.3kg", () => {
    const r = analyze(input(), k);
    expect(r.diet.bodyType.code).toBe("T8");
    expect(r.diet.targets.stdWeight).toBe(65.1);
    expect(r.diet.targets.kcal).toBe(1650);
    expect(r.diet.targets.weightGoal).toBe(73.3);
  });
  it("신장 기능 저하면 신장 보호식이 주 패턴, 고단백 항목 제외", () => {
    const r = analyze(input({ egfr: 50 }), k);
    expect(r.diet.primary.code).toBe("RENAL");
    expect(r.diet.library.INCREASE.some((x) => x.id === "L05")).toBe(false);
  });
  it("ARB 복용 시 칼륨 항목은 '의료진 확인' 문구로 바뀜", () => {
    const r = analyze(input({ sbp: 150 }, {}, [med("텔미사르탄", ["ARB"])]), k);
    const l02 = r.diet.library.INCREASE.find((x) => x.id === "L02");
    if (l02) expect(l02.title).toContain("의료진");
  });
});

describe("진료비", () => {
  it("5년 예상 = 기본 + 질환 추가, 위험 높을수록 추가 비용 증가", () => {
    const risky = analyze({ ...input({}, { smoking: "CURRENT", cigarettesPerDay: 20 }), costs: [{ year: 2025, totalCost: 2000000 }] }, k);
    const ok = analyze({ ...healthy(), costs: [{ year: 2025, totalCost: 2000000 }] }, k);
    expect(risky.cost.projection).toHaveLength(5);
    for (const p of risky.cost.projection) expect(p.total).toBe(p.base + p.added);
    expect(risky.cost.projection[0].added).toBeGreaterThan(ok.cost.projection[0].added);
  });
});
