/**
 * DB 시드: 약품 DB(업로드 엑셀 변환본) + 설정표(knowledge.ts) + 근거 문헌 + 데모 사용자.
 * 실행: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { citations } from "./seed-data/citations";
import * as K from "./seed-data/knowledge";
import { seedDemoUser } from "./seed-data/demo";

const prisma = new PrismaClient();
const DATA = path.join(__dirname, "data");

function load<T = any>(name: string): T {
  const file = path.join(DATA, name);
  const buf = readFileSync(file);
  return JSON.parse((name.endsWith(".gz") ? gunzipSync(buf) : buf).toString("utf-8"));
}
const num = (v: unknown) => (v == null || v === "" ? 0 : Number(v));
const csv = (v: unknown) => (v == null ? "" : String(v).replace(/;\s*/g, ","));

async function chunked<T>(rows: T[], size: number, fn: (part: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size));
}

async function seedDrugs() {
  await prisma.$transaction([
    prisma.drugProduct.deleteMany(), prisma.drugIngredient.deleteMany(), prisma.drugClass.deleteMany(),
    prisma.nutrientDepletion.deleteMany(), prisma.drugCaution.deleteMany(), prisma.nutrient.deleteMany(),
  ]);

  const classes = load<any[]>("drug_classes.json");
  await prisma.drugClass.createMany({
    data: classes.map((c) => ({
      id: c["약효군ID"], midName: c["중분류(약제유형)"], subName: c["소분류(계열)"], displayName: c["표시명"],
      ingredientCount: num(c["성분수"]), productCount: num(c["제품수"]),
      depletionUse: c["소모영양소(추천사용)"], depletionRef: c["소모영양소(참고)"], caution: c["복용주의"],
    })),
  });

  const ingToRow = (r: any, review: boolean) => ({
    durCode: r["DUR성분코드"], rawName: r["성분명(원문)"], atc: r["ATC코드"], atcName: r["ATC성분명(정규화)"],
    atcGroup: r["ATC 대분류"], classSource: r["분류출처"], classId: r["약효군ID"] ?? "UNCLASSIFIED",
    midName: r["중분류(약제유형)"], subName: r["소분류(계열)"], displayName: r["표시명"],
    productCount: num(r["제품수"]), depletionNote: r["소모영양소(근거등급)"], needsReview: review,
  });
  const reviewCodes = new Set(load<any[]>("drug_ingredients_review.json").map((r) => r["DUR성분코드"]));
  const ings = load<any[]>("drug_ingredients.json.gz").map((r) => ingToRow(r, reviewCodes.has(r["DUR성분코드"])));
  await chunked(ings, 500, (part) => prisma.drugIngredient.createMany({ data: part }));

  const products = load<any[]>("drug_products.json.gz");
  const seen = new Set<string>();
  const rows = products.filter((p) => {
    const k = p["제품코드"];
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).map((p) => ({
    code: p["제품코드"], listType: String(p["구분"] ?? "").replace("품목리스트", ""), mainCode: p["주성분코드"],
    name: p["제품명"], company: p["업소명"], route: p["제형경로"], ingredientCount: num(p["성분수"]),
    displayType: p["약제유형(표시)"],
    ingredientCodes: (p.ings as string[][]).map((i) => i[0]).join(","),
    classIds: [...new Set((p.ings as string[][]).map((i) => i[3]).filter(Boolean))].join(","),
  }));
  await chunked(rows, 1000, (part) => prisma.drugProduct.createMany({ data: part }));

  const depl = load<any[]>("nutrient_depletions.json");
  await prisma.nutrientDepletion.createMany({
    data: depl.map((d) => ({
      mapId: d["매핑ID"], classId: d["약효군ID"], className: d["약효군"], nutrientCode: d["영양소코드"], nutrientName: d["영양소"],
      mechanism: d["기전"], grade: d["근거등급"], useInEngine: d["추천엔진사용"] === "Y", condition: d["적용조건"] ?? "",
      appText: d["앱 안내문구"] ?? "", monitoring: d["모니터링 권고"], citationIds: csv(d["근거문헌ID"]).split(",").map((r) => `DRUG-${r.trim()}`).join(","),
    })),
  });

  const cautions = load<any[]>("drug_cautions.json");
  await prisma.drugCaution.createMany({
    data: cautions.map((c) => ({
      cautionId: c["주의ID"], classId: c["약효군ID"], className: c["약효군"], nutrientCode: c["영양소코드"], nutrientName: c["영양소"],
      type: c["유형"], content: c["내용"], citationIds: csv(c["근거문헌ID"]).split(",").map((r) => `DRUG-${r.trim()}`).join(","),
    })),
  });

  const nutrients = load<any[]>("nutrients.json");
  const extra = [{ 영양소코드: "OMEGA3", 영양소: "오메가3" }];
  await prisma.nutrient.createMany({
    data: [...nutrients, ...extra].map((n) => ({
      code: n["영양소코드"], name: n["영양소"],
      role: K.nutrientInfo[n["영양소코드"]]?.role, symptom: K.nutrientInfo[n["영양소코드"]]?.symptom,
    })),
  });

  return { classes: classes.length, ingredients: ings.length, products: rows.length, depletions: depl.length };
}

async function seedCitations() {
  await prisma.citation.deleteMany();
  const drugRefs = load<any[]>("drug_references.json").map((r) => ({
    id: `DRUG-${r["근거ID"]}`, domain: "DRUG", text: r["문헌"], url: r["링크"], note: `${r["연구유형"]} · ${r["핵심 내용"]}`, checked: true,
  }));
  await prisma.citation.createMany({ data: [...citations.map((c) => ({ checked: true, ...c })), ...drugRefs] });
}

async function seedKnowledge() {
  const j = JSON.stringify;
  await prisma.$transaction([
    prisma.setting.deleteMany(), prisma.indicatorNorm.deleteMany(), prisma.indicator.deleteMany(),
    prisma.diseaseFactor.deleteMany(), prisma.disease.deleteMany(), prisma.cancerFactor.deleteMany(), prisma.cancer.deleteMany(),
    prisma.riskFactor.deleteMany(), prisma.habitContent.deleteMany(), prisma.importanceItem.deleteMany(),
    prisma.interactionRule.deleteMany(), prisma.bodyType.deleteMany(), prisma.dietTag.deleteMany(), prisma.dietPattern.deleteMany(),
    prisma.dietLibraryItem.deleteMany(), prisma.diyMeal.deleteMany(), prisma.costStat.deleteMany(), prisma.diseaseCost.deleteMany(),
  ]);

  await prisma.setting.createMany({ data: K.settings.map((s) => ({ ...s, value: j(s.value) })) });
  await prisma.indicator.createMany({ data: K.indicators.map((i) => ({ ...i, bands: j(i.bands) })) });
  // 입체적 건강분석 MVP 의 공단 참조표준 기준표가 있으면 해당 지표는 그 값으로 대체
  const nhisFile = path.join(__dirname, "seed-data", "nhis-norms.json");
  const nhis = existsSync(nhisFile) ? (JSON.parse(readFileSync(nhisFile, "utf-8")) as (K.NormRow & { scale?: string; logSd?: number | null; yearsPerSd?: number; regressionSlope?: number })[]) : [];
  const replaced = new Set(nhis.map((r) => r.indicatorCode));
  const norms = [...K.indicatorNorms.filter((n) => !replaced.has(n.indicatorCode)), ...nhis.map(({ scale: _s, logSd: _l, yearsPerSd: _y, regressionSlope: _b, ...r }) => r)];
  await prisma.indicatorNorm.createMany({ data: norms });
  const tgLog = nhis.filter((r) => r.indicatorCode === "tg" && r.logSd != null && r.ageFrom >= 30 && r.ageFrom <= 70);
  if (tgLog.length) {
    const avg = (sex: string) => { const x = tgLog.filter((r) => r.sex === sex); return +(x.reduce((s, r) => s + r.logSd!, 0) / x.length).toFixed(3); };
    await prisma.setting.update({ where: { key: "mets.logTgSd" }, data: { value: j({ M: avg("M"), F: avg("F") }), provisional: false } });
  }
  await prisma.disease.createMany({ data: K.diseases });
  await prisma.diseaseFactor.createMany({ data: K.diseaseFactors });
  await prisma.cancer.createMany({ data: K.cancers.map((c) => ({ ...c, screeningRule: c.screeningRule ? j(c.screeningRule) : null })) });
  await prisma.cancerFactor.createMany({ data: K.cancerFactors });
  await prisma.riskFactor.createMany({ data: K.riskFactors });
  await prisma.habitContent.createMany({ data: K.habits });
  await prisma.importanceItem.createMany({ data: K.importanceItems });
  await prisma.interactionRule.createMany({ data: K.interactionRules });
  await prisma.bodyType.createMany({ data: K.bodyTypes.map((b) => ({ ...b, plate: j(b.plate), diseases: j(b.diseases) })) });
  await prisma.dietPattern.createMany({ data: K.dietPatterns });
  await prisma.dietTag.createMany({ data: K.dietTags.map((t) => ({ ...t, limits: j(t.limits) })) });
  await prisma.dietLibraryItem.createMany({ data: K.dietLibrary });
  await prisma.diyMeal.createMany({ data: K.diyMeals });
  await prisma.costStat.createMany({ data: K.costStats });
  await prisma.diseaseCost.createMany({ data: K.diseaseCosts });
}

async function main() {
  const t = Date.now();
  await seedCitations();
  await seedKnowledge();
  const drugs = await seedDrugs();
  const demo = await seedDemoUser(prisma);
  console.log("seed done", { ...drugs, demoUser: demo, ms: Date.now() - t });
}

main().finally(() => prisma.$disconnect());
