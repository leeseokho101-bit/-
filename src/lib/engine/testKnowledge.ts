/** 테스트용: DB 없이 시드 데이터로 Knowledge 를 만듭니다. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { citations } from "../../../prisma/seed-data/citations";
import * as K from "../../../prisma/seed-data/knowledge";
import type { Knowledge } from "./knowledge";

const DATA = path.join(__dirname, "../../../prisma/data");
const load = (n: string) => JSON.parse(readFileSync(path.join(DATA, n), "utf-8"));

export function testKnowledge(): Knowledge {
  const depl = load("nutrient_depletions.json") as any[];
  const cautions = load("drug_cautions.json") as any[];
  const classes = load("drug_classes.json") as any[];
  const nutr = load("nutrients.json") as any[];
  const pre = (s: string | null) => (s ?? "").split(/[;,]\s*/).filter(Boolean).map((r) => `DRUG-${r}`).join(",");
  return {
    settings: Object.fromEntries(K.settings.map((s) => [s.key, { value: s.value, provisional: s.provisional }])),
    indicators: K.indicators.map((i) => Object.assign({ subName: null, note: null }, i)) as any,
    norms: (() => {
      let nhis: K.NormRow[] = [];
      try { nhis = JSON.parse(readFileSync(path.join(__dirname, "../../../prisma/seed-data/nhis-norms.json"), "utf-8")); } catch { /* 없으면 임시값 */ }
      const rep = new Set(nhis.map((r) => r.indicatorCode));
      return [...K.indicatorNorms.filter((n) => !rep.has(n.indicatorCode)), ...nhis.map(({ indicatorCode, sex, ageFrom, ageTo, mean, sd, slope, residualSd, provisional, source }) => ({ indicatorCode, sex, ageFrom, ageTo, mean, sd, slope, residualSd, provisional, source }))];
    })(),
    diseases: K.diseases.map((d) => Object.assign({ maxOf: null, betaAge: null }, d)) as any,
    diseaseFactors: K.diseaseFactors.map((f) => Object.assign({ sex: "B", hr: null, perUnit: null, refValue: null, targetValue: null, threshold: null, loading: null, modifiable: true, provisional: false }, f)) as any,
    cancers: K.cancers.map((c) => Object.assign({ popMeanRR: 1, period: null, symptoms: null, lowerTips: null, foods: null, screening: null, screeningRule: null, icon: null }, c)) as any,
    cancerFactors: K.cancerFactors.map((f) => Object.assign({ provisional: false, note: null }, f)) as any,
    riskFactors: K.riskFactors.map((r) => Object.assign({ shortLabel: null, icon: null, modifiable: true }, r)) as any,
    habits: K.habits as any,
    importance: K.importanceItems,
    citations: Object.fromEntries(citations.map((c) => [c.id, Object.assign({ url: null, note: null, checked: true }, c)])) as any,
    drugClasses: Object.fromEntries(classes.map((c) => [c["약효군ID"], { id: c["약효군ID"], midName: c["중분류(약제유형)"], subName: c["소분류(계열)"], displayName: c["표시명"] }])),
    depletions: depl.map((d) => ({ mapId: d["매핑ID"], classId: d["약효군ID"], className: d["약효군"], nutrientCode: d["영양소코드"], nutrientName: d["영양소"], mechanism: d["기전"], grade: d["근거등급"], useInEngine: d["추천엔진사용"] === "Y", condition: d["적용조건"] ?? "", appText: d["앱 안내문구"] ?? "", monitoring: d["모니터링 권고"], citationIds: pre(d["근거문헌ID"]) })),
    cautions: cautions.map((c) => ({ cautionId: c["주의ID"], classId: c["약효군ID"], nutrientCode: c["영양소코드"], nutrientName: c["영양소"], type: c["유형"], content: c["내용"], citationIds: pre(c["근거문헌ID"]) })),
    nutrients: Object.fromEntries([...nutr, { 영양소코드: "OMEGA3", 영양소: "오메가3" }].map((n) => [n["영양소코드"], { code: n["영양소코드"], name: n["영양소"], role: K.nutrientInfo[n["영양소코드"]]?.role ?? null, symptom: K.nutrientInfo[n["영양소코드"]]?.symptom ?? null }])),
    interactions: K.interactionRules.map((r) => Object.assign({ classIds: null, labRule: null, dietAction: null, citationIds: null }, r)) as any,
    bodyTypes: K.bodyTypes.map((b) => Object.assign({ messageStyle: null }, b)) as any,
    dietTags: K.dietTags as any,
    dietPatterns: K.dietPatterns,
    dietLibrary: K.dietLibrary.map((l) => Object.assign({ offWhen: null, altText: null }, l)) as any,
    mealProducts: [],
    diyMeals: K.diyMeals,
    costStats: K.costStats,
    diseaseCosts: Object.fromEntries(K.diseaseCosts.map((d) => [d.code, Object.assign({ onsetCost: null, baseInc5y: 0 }, d)])) as any,
  };
}
