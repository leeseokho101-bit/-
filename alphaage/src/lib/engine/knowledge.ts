/**
 * 엔진이 쓰는 참조 데이터 묶음. DB 설정표를 한 번 읽어 메모리에 둡니다.
 * 엔진 함수는 (입력, Knowledge) → 결과 인 순수 함수라 테스트에서 DB 없이 쓸 수 있습니다.
 */
import type { PrismaClient } from "@prisma/client";

export type Level = "ok" | "mid" | "warn" | "risk";
export interface Band { label: string; max?: number; level: Level }

export interface Knowledge {
  settings: Record<string, { value: any; provisional: boolean }>;
  indicators: {
    code: string; name: string; subName: string | null; unit: string; domain: string; direction: number;
    inComposite: boolean; bands: Band[] | { M: Band[]; F: Band[] }; sortOrder: number; note: string | null;
  }[];
  norms: { indicatorCode: string; sex: string; ageFrom: number; ageTo: number; mean: number; sd: number; slope: number; residualSd: number; provisional: boolean }[];
  diseases: { code: string; name: string; method: string; betaAge: number | null; maxOf: string | null; bodyPart: string | null; provisional: boolean; citationIds: string | null; sortOrder: number }[];
  diseaseFactors: {
    diseaseCode: string; factorCode: string; label: string; kind: string; sex: string; hr: number | null; perUnit: number | null;
    refValue: number | null; targetValue: number | null; threshold: string | null; loading: number | null; modifiable: boolean;
    provisional: boolean; citationIds: string | null; advice: string | null;
  }[];
  cancers: {
    code: string; name: string; sexes: string; gradeM: string | null; gradeF: string | null; period: string | null; popMeanRR: number;
    symptoms: string | null; lowerTips: string | null; foods: string | null; screening: string | null; screeningRule: any;
    sortOrder: number; icon: string | null; citationIds: string | null;
  }[];
  cancerFactors: { cancerCode: string; factorCode: string; sex: string; rr: number; provisional: boolean; citationIds: string | null; note: string | null }[];
  riskFactors: { code: string; label: string; shortLabel: string | null; icon: string | null; modifiable: boolean; group: string }[];
  habits: { id: string; title: string; subtitle: string; icon: string | null; triggers: string; priority: number; citationIds: string | null }[];
  importance: { id: string; title: string; detail: string; action: string; rank: number }[];
  citations: Record<string, { id: string; domain: string; text: string; url: string | null; note: string | null; checked: boolean }>;
  drugClasses: Record<string, { id: string; midName: string; subName: string; displayName: string }>;
  depletions: { mapId: string; classId: string; className: string; nutrientCode: string; nutrientName: string; mechanism: string; grade: string; useInEngine: boolean; condition: string; appText: string; monitoring: string | null; citationIds: string }[];
  cautions: { cautionId: string; classId: string; nutrientCode: string; nutrientName: string; type: string; content: string; citationIds: string }[];
  nutrients: Record<string, { code: string; name: string; role: string | null; symptom: string | null }>;
  interactions: { id: string; classIds: string | null; labRule: string | null; title: string; detail: string; dietAction: string | null; citationIds: string | null }[];
  bodyTypes: { code: string; name: string; bmiClass: string; waistClass: string; direction: string; kcalFactor: number; weightGoal: string; plate: Record<string, string>; description: string; diseases: { name: string; why: string }[]; messageStyle: string | null }[];
  dietTags: { code: string; name: string; rule: string; pattern: string | null; priority: number; limits: Record<string, any>; citation: string | null }[];
  dietPatterns: { code: string; name: string; line: string; rank: number; filterTags: string }[];
  dietLibrary: { id: string; category: string; title: string; detail: string; tags: string; offWhen: string | null; altText: string | null; sortOrder: number }[];
  mealProducts: { id: string; name: string; vendor: string | null; price: number | null; kcal: number; sodium: number; carb: number; sugar: number; protein: number; fat: number; satFat: number; fiber: number; potassium: number | null; phosphorus: number | null; grain: string | null; proteinSrc: string | null; cooking: string | null; allergens: string | null; url: string | null; dietitian: boolean }[];
  diyMeals: { id: string; slot: string; pattern: string; menu: string; kcal: number; sodium: number }[];
  costStats: { sex: string; ageFrom: number; ageTo: number; year: number; avgCost: number; provisional: boolean }[];
  diseaseCosts: Record<string, { code: string; name: string; annualCost: number; onsetCost: number | null; baseInc5y: number; provisional: boolean }>;
}

export function setting<T = any>(k: Knowledge, key: string, fallback?: T): T {
  const s = k.settings[key];
  return s === undefined ? (fallback as T) : (s.value as T);
}

const byKey = <T, K extends keyof T>(rows: T[], key: K) =>
  Object.fromEntries(rows.map((r) => [r[key] as unknown as string, r])) as Record<string, T>;

export async function loadKnowledge(prisma: PrismaClient): Promise<Knowledge> {
  const [settings, indicators, norms, diseases, diseaseFactors, cancers, cancerFactors, riskFactors, habits, importance,
    citations, drugClasses, depletions, cautions, nutrients, interactions, bodyTypes, dietTags, dietPatterns, dietLibrary,
    mealProducts, diyMeals, costStats, diseaseCosts] = await Promise.all([
    prisma.setting.findMany(), prisma.indicator.findMany({ orderBy: { sortOrder: "asc" } }), prisma.indicatorNorm.findMany(),
    prisma.disease.findMany({ orderBy: { sortOrder: "asc" } }), prisma.diseaseFactor.findMany(),
    prisma.cancer.findMany({ orderBy: { sortOrder: "asc" } }), prisma.cancerFactor.findMany(), prisma.riskFactor.findMany(),
    prisma.habitContent.findMany({ orderBy: { priority: "asc" } }), prisma.importanceItem.findMany({ orderBy: { rank: "asc" } }),
    prisma.citation.findMany(), prisma.drugClass.findMany(), prisma.nutrientDepletion.findMany(), prisma.drugCaution.findMany(),
    prisma.nutrient.findMany(), prisma.interactionRule.findMany(), prisma.bodyType.findMany(), prisma.dietTag.findMany(),
    prisma.dietPattern.findMany(), prisma.dietLibraryItem.findMany({ orderBy: { sortOrder: "asc" } }), prisma.mealProduct.findMany(),
    prisma.diyMeal.findMany(), prisma.costStat.findMany(), prisma.diseaseCost.findMany(),
  ]);
  const P = JSON.parse;
  return {
    settings: Object.fromEntries(settings.map((s) => [s.key, { value: P(s.value), provisional: s.provisional }])),
    indicators: indicators.map((i) => ({ ...i, bands: P(i.bands) })),
    norms, diseases, diseaseFactors,
    cancers: cancers.map((c) => ({ ...c, screeningRule: c.screeningRule ? P(c.screeningRule) : null })),
    cancerFactors, riskFactors, habits, importance,
    citations: byKey(citations, "id"),
    drugClasses: byKey(drugClasses, "id"),
    depletions, cautions,
    nutrients: byKey(nutrients, "code"),
    interactions,
    bodyTypes: bodyTypes.map((b) => ({ ...b, plate: P(b.plate), diseases: P(b.diseases) })),
    dietTags: dietTags.map((t) => ({ ...t, limits: P(t.limits) })),
    dietPatterns, dietLibrary, mealProducts, diyMeals, costStats,
    diseaseCosts: byKey(diseaseCosts, "code"),
  };
}

let cache: { at: number; k: Promise<Knowledge> } | null = null;
/** 서버 프로세스 안에서 5분 캐시 */
export function getKnowledge(prisma: PrismaClient): Promise<Knowledge> {
  if (!cache || Date.now() - cache.at > 5 * 60_000) cache = { at: Date.now(), k: loadKnowledge(prisma) };
  return cache.k;
}
