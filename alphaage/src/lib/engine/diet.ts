/**
 * 체형·질환 맞춤 식단 — 「체형·질환 맞춤 식단 추천 로직과 도시락 연계」
 *  1) 체형: BMI 4단계 × 허리 2단계 = 8유형, 표준체중·하루 열량
 *  2) 질환·위험 태그 → 3) 주 패턴 1개 + 보조 최대 2개 → 4) 영양 기준 합성(가장 엄격한 값)
 *  5) 충돌 규칙 → 6) 늘리기·바꾸기·줄이기 라이브러리 → 7) 도시락 매칭(없으면 직접 차리기)
 */
import { setting, type Knowledge } from "./knowledge";
import type { Facts } from "./facts";
import type { CancerResult } from "./cancer";
import type { DiseaseResult } from "./disease";

export interface DietResult {
  bodyType: { code: string; name: string; description: string; direction: string; bmiClass: string; waistClass: string; messageStyle: string | null };
  grid: { code: string; name: string; bmiClass: string; waistClass: string; active: boolean }[];
  metrics: { bmi: number | null; waist: number | null; whr: number | null; height: number | null; weight: number | null };
  basis: string;
  chain: { title: string; evidence: string; tone: "risk" | "warn" }[];
  diseases: { name: string; evidence: string; icon: string }[];
  targets: { kcal: number; stdWeight: number; weightGoal: number | null; weightGoalText: string; waistGoal: string; sodiumMax: number; fiberMin: number; proteinPerKgMax: number | null };
  plate: Record<string, string>;
  tags: { code: string; name: string; priority: number }[];
  primary: { code: string; name: string; line: string };
  secondary: { code: string; name: string; line: string }[];
  dietName: string;
  prescriptions: { code: string; name: string; headline: string; rule: string; chips: string[]; bullets: string[] }[];
  library: Record<"INCREASE" | "SWAP" | "REDUCE", { id: string; title: string; detail: string; tags: string[] }[]>;
  meals: { slot: string; menu: string; kcal: number; sodium: number; source: "PRODUCT" | "DIY"; reasons: string[]; url?: string | null }[];
  mealSource: "PRODUCT" | "DIY";
  notices: string[];
  citationIds: string[];
}

const SLOT_NAME: Record<string, string> = { BREAKFAST: "아침", LUNCH: "점심", DINNER: "저녁", SNACK: "간식" };
export { SLOT_NAME };

function bmiClass(b: number | null) {
  if (b == null) return "NORMAL";
  return b < 18.5 ? "UNDER" : b < 23 ? "NORMAL" : b < 25 ? "OVER" : "OBESE";
}
const roundTo = (x: number, step: number) => Math.round(x / step) * step;

export function computeDiet(f: Facts, k: Knowledge, cancer: CancerResult, disease: DiseaseResult): DietResult {
  const M = f.sex === "M";
  const c = f.c;
  const waistCut = M ? 90 : 85;
  const bc = bmiClass(f.bmi);
  const wc = (c.waist ?? 0) >= waistCut ? "HIGH" : "NORMAL";
  const bt = k.bodyTypes.find((b) => b.bmiClass === bc && b.waistClass === wc) ?? k.bodyTypes.find((b) => b.code === "T2")!;

  // 목표
  const h = (c.height ?? 170) / 100;
  const stdWeight = Math.round(h * h * (M ? 22 : 21) * 10) / 10;
  const floor = setting<Record<string, number>>(k, "diet.kcalFloor", { M: 1500, F: 1200 })[f.sex];
  const kcal = roundTo(Math.max(stdWeight * bt.kcalFactor, floor), 50);
  const lossPct: Record<string, number> = { T3: 0.03, T4: 0.05, T7: 0.05, T8: 0.05 };
  let weightGoal: number | null = null, weightGoalText = bt.weightGoal;
  if (lossPct[bt.code] && c.weight) { weightGoal = Math.round(c.weight * (1 - lossPct[bt.code]) * 10) / 10; weightGoalText = `현재의 ${lossPct[bt.code] * 100}% 감량`; }
  else if (bt.code === "T1") { weightGoal = stdWeight; weightGoalText = "표준체중 방향으로 증량"; }
  else if (c.weight) { weightGoal = c.weight; weightGoalText = "현 체중 유지"; }
  const waistGoal = wc === "HIGH" ? `${waistCut}cm 미만` : "현재 유지";

  // 태그 판정 (기준값은 설정표 DietTag.rule 과 같은 값)
  const has = (x: string) => f.flags.has(x);
  const ggtHigh = (c.ggt ?? 0) > (M ? 63 : 35);
  const focus = new Set(cancer.focus.map((x) => x.code));
  const lipidMed = ["STATIN", "FIBRATE", "BAS", "NIACIN", "LIPID_OTHER"].some((i) => f.medClassIds.has(i));
  const tagHit: Record<string, boolean> = {
    CKD: (c.egfr != null && c.egfr < 60) || c.urineProtein === "POS",
    DM: has("DIABETES"),
    HTN: has("HTN_140") || (c.dbp ?? 0) >= 90,
    BP_WARN: !has("HTN_140") && ((c.sbp ?? 0) >= 130 || (c.dbp ?? 0) >= 80),
    LDL_HIGH: (c.ldl ?? 0) >= 130 || lipidMed,
    TG_HIGH: (c.tg ?? 0) >= 150,
    HDL_LOW: c.hdl != null && c.hdl < (M ? 40 : 50),
    LIVER: has("LIVER_DISEASE") || (c.alt ?? 0) > 40 || ggtHigh,
    OBESE: ["T4", "T7", "T8"].includes(bt.code),
    IFG: !has("DIABETES") && (c.fbg ?? 0) >= 100 && (c.fbg ?? 0) <= 125,
    GASTRIC: focus.has("STOMACH") || has("SALTY"),
    CRC: focus.has("COLORECTAL"),
    ANEMIA: has("LOW_HB"),
    BONE: (!M && !!f.a.menopause) || f.medClassIds.has("CORTICOSTEROID"),
    UNDER: ["T1", "T5"].includes(bt.code),
  };
  const tags = k.dietTags.filter((t) => tagHit[t.code]).sort((a, b) => a.priority - b.priority);

  // 주 패턴 · 보조 조건
  const patternOf = (code: string | null) => k.dietPatterns.find((p) => p.code === code);
  const patterned = tags.filter((t) => t.pattern && t.priority <= 4 && t.pattern !== "GAIN")
    .sort((a, b) => a.priority - b.priority || (patternOf(a.pattern)!.rank - patternOf(b.pattern)!.rank));
  let primaryCode = patterned[0]?.pattern ?? (tagHit.UNDER ? "GAIN" : "BALANCED");
  // 같은 순위면 신장 보호식 > 당뇨식 > 저염 DASH > 지중해식 > 간 보호
  const sameTop = patterned.filter((t) => t.priority === patterned[0]?.priority).map((t) => patternOf(t.pattern)!).sort((a, b) => a.rank - b.rank);
  if (sameTop.length) primaryCode = sameTop[0].code;
  const primary = patternOf(primaryCode)!;
  const secondary: typeof k.dietPatterns = [];
  for (const t of patterned) {
    const p = patternOf(t.pattern)!;
    if (p.code === primary.code || secondary.some((s) => s.code === p.code)) continue;
    // 지중해식·저당 지중해식은 하나로
    if (p.code.endsWith("MED") && (primary.code.endsWith("MED") || secondary.some((s) => s.code.endsWith("MED")))) continue;
    if (secondary.length < 2) secondary.push(p);
  }
  const kcalMod = tagHit.OBESE || tagHit.UNDER;
  const dietName = `${kcalMod ? `${kcal.toLocaleString()} kcal ` : ""}${primary.name}${secondary.length ? ` · ${secondary.map((s) => s.name).join(" · ")}` : ""}`;

  // 영양 기준 합성
  const lim = tags.map((t) => t.limits);
  const minOf = (key: string, dflt: number) => Math.min(dflt, ...lim.map((l) => l[key]).filter((v): v is number => typeof v === "number"));
  const maxOf = (key: string, dflt: number) => Math.max(dflt, ...lim.map((l) => l[key]).filter((v): v is number => typeof v === "number"));
  const sodiumMax = minOf("sodiumMax", 2000);
  const fiberMin = maxOf("fiberMin", 25);
  const proteinPerKgMax = tagHit.CKD ? minOf("proteinPerKgMax", 0.8) : null;

  // 충돌 규칙 → 끄는 조건
  const kRaising = ["ACEI", "ARB", "K_SPARING"].some((i) => f.medClassIds.has(i));
  const off = new Set<string>();
  if ((c.egfr ?? 999) < 45) off.add("EGFR_LT45");
  if (kRaising) off.add("K_RAISING_DRUG");
  if (has("GOUT")) off.add("GOUT");
  if (tagHit.CKD) off.add("CKD");
  if (tagHit.UNDER) off.add("UNDER");
  const notices: string[] = [];
  if (tagHit.CKD) notices.push("신장 기능 저하: 단백질 0.8 g/kg 이하가 우선이며 고단백 식품은 권하지 않습니다. 칼륨·인 제한은 의료진과 정하세요.");
  if (kRaising) notices.push("혈압약(ACE억제제·ARB·칼륨보존 이뇨제)을 드시면 칼륨 저염소금은 의사와 상의 후 사용하세요.");
  if (f.medClassIds.has("WARFARIN")) notices.push("와파린을 드시면 녹색채소는 매일 비슷한 양으로 드세요.");
  if (tagHit.TG_HIGH || tagHit.LIVER) notices.push("과일은 하루 주먹 1개, 과일주스는 제외합니다.");
  if (f.medClassIds.has("INSULIN") || (tagHit.CKD && (c.egfr ?? 99) < 60)) notices.push("이 결과지는 일반 식생활 안내입니다. 의료진·영양사 상담을 함께 받으세요.");

  // 라이브러리
  const userTags = new Set(tags.map((t) => t.code).concat(wc === "HIGH" ? ["WAIST"] : []));
  const primaryTags = new Set(k.dietTags.filter((t) => t.pattern === primary.code).map((t) => t.code));
  const library = { INCREASE: [], SWAP: [], REDUCE: [] } as DietResult["library"];
  const scored = k.dietLibrary.map((it) => {
    const t = it.tags.split(",").map((s) => s.trim());
    const match = t.filter((x) => userTags.has(x));
    const offHit = (it.offWhen ?? "").split(",").map((s) => s.trim()).some((x) => x && off.has(x));
    return { it, match, offHit, prim: t.some((x) => primaryTags.has(x)) ? 1 : 0 };
  }).filter((x) => x.match.length && (!x.offHit || x.it.altText))
    .sort((a, b) => b.match.length - a.match.length || b.prim - a.prim || a.it.sortOrder - b.it.sortOrder);
  for (const s of scored) {
    const cat = s.it.category as keyof typeof library;
    if (library[cat].length >= 4) continue;
    library[cat].push({ id: s.it.id, title: s.offHit ? s.it.altText! : s.it.title, detail: s.offHit ? "" : s.it.detail, tags: s.match.map((m) => k.dietTags.find((t) => t.code === m)?.name ?? (m === "WAIST" ? "복부비만" : m)) });
  }

  // 처방 카드 (주 패턴 + 보조)
  const prescriptions = [primary, ...secondary].map((p) => {
    const related = tags.filter((t) => t.pattern === p.code || (p.code.endsWith("MED") && t.pattern?.endsWith("MED")));
    const relatedCodes = new Set(related.map((t) => t.code));
    const bullets = scored.filter((s) => s.it.tags.split(",").some((x) => relatedCodes.has(x.trim()))).slice(0, 3).map((s) => (s.offHit ? s.it.altText! : `${s.it.title} — ${s.it.detail}`));
    const rule = p.code === "DASH" || p.code === "RENAL" ? `나트륨 하루 ${sodiumMax.toLocaleString()}mg 이하` : p.code === "DIABETIC" ? "채소 → 단백질 → 밥 순서로" : p.code.endsWith("MED") ? "등푸른생선 주 2회" : p.code === "LIVER" ? "술·단 음료 끊기" : p.code === "GAIN" ? "끼니마다 단백질 반찬" : "채소 ½ · 단백질 ¼ · 통곡물 ¼";
    return { code: p.code, name: p.name, headline: p.line, rule, chips: related.map((t) => t.name).concat(p.code === primary.code && tagHit.OBESE ? [bt.name] : []), bullets };
  });

  // 끼니 매칭
  const split = setting<Record<string, number>>(k, "diet.mealSplit", { BREAKFAST: 0.25, LUNCH: 0.35, DINNER: 0.3, SNACK: 0.1 });
  const meals: DietResult["meals"] = [];
  let mealSource: "PRODUCT" | "DIY" = "DIY";
  if (k.mealProducts.length) {
    const sugarMax = setting<number>(k, "diet.mealSugarMax", 10);
    for (const slot of ["LUNCH", "DINNER"]) {
      const budgetK = kcal * split[slot], budgetNa = sodiumMax * split[slot];
      const ok = k.mealProducts.filter((p) =>
        Math.abs(p.kcal - budgetK) <= budgetK * 0.15 &&
        (!["DASH", "RENAL"].includes(primary.code) || p.sodium <= budgetNa * 1.15) &&
        (!primary.code.endsWith("MED") || p.satFat <= (p.kcal * 0.07) / 9) &&
        (!["DIABETIC", "LOWSUGAR_MED", "LIVER"].includes(primary.code) || p.sugar <= sugarMax) &&
        (!proteinPerKgMax || p.protein <= proteinPerKgMax * stdWeight * split[slot]) &&
        (!tagHit.CRC || p.proteinSrc !== "PROCESSED"));
      const score = (p: (typeof ok)[number]) =>
        35 * Math.max(0, 1 - p.sodium / budgetNa) + 20 * Math.min(1, p.fiber / 8) + 15 * Math.max(0, 1 - p.satFat / 10) + 15 * Math.max(0, 1 - p.sugar / 20)
        + 15 * (1 - Math.min(1, Math.abs(p.kcal - budgetK) / budgetK))
        + (p.grain === "MULTI" ? 5 : 0) + (["FISH", "TOFU"].includes(p.proteinSrc ?? "") ? 5 : 0)
        - (p.cooking === "FRY" ? 10 : 0) - (p.cooking === "GRILL_FIRE" && focus.has("STOMACH") ? 10 : 0);
      const best = ok.sort((a, b) => score(b) - score(a))[0];
      if (best) {
        mealSource = "PRODUCT";
        meals.push({ slot, menu: best.name, kcal: Math.round(best.kcal), sodium: Math.round(best.sodium), source: "PRODUCT", url: best.url, reasons: [`나트륨 ${Math.round(best.sodium)} mg`, `식이섬유 ${best.fiber} g`, ...(best.grain === "MULTI" ? ["잡곡밥"] : [])] });
      }
    }
  }
  for (const slot of ["BREAKFAST", "LUNCH", "DINNER", "SNACK"]) {
    if (meals.some((m) => m.slot === slot)) continue;
    const pick = k.diyMeals.find((m) => m.slot === slot && m.pattern.split(",").includes(primary.code))
      ?? k.diyMeals.find((m) => m.slot === slot && m.pattern.split(",").includes("BALANCED"));
    if (pick) meals.push({ slot, menu: pick.menu, kcal: pick.kcal, sodium: pick.sodium, source: "DIY", reasons: [] });
  }
  meals.sort((a, b) => ["BREAKFAST", "LUNCH", "DINNER", "SNACK"].indexOf(a.slot) - ["BREAKFAST", "LUNCH", "DINNER", "SNACK"].indexOf(b.slot));

  // STEP 2 — 이 체형이 부르는 질환 (데이터 근거 붙이기)
  const mets = disease.list.find((d) => d.code === "METS");
  const crc = cancer.list.find((x) => x.code === "COLORECTAL");
  const evidenceFor = (name: string): string => {
    if (name.includes("대사증후군")) return mets?.metsCount != null ? `${mets.metsCount}개 기준 해당` : "";
    if (name.includes("고혈압")) return [c.sbp != null ? `${c.sbp}/${c.dbp ?? "-"}` : "", c.tg != null ? `중성지방 ${c.tg}` : "", c.fbg != null && name.includes("당뇨") ? `공복혈당 ${c.fbg}` : ""].filter(Boolean).join(" · ");
    if (name.includes("지방간")) return [c.ggt != null ? `감마GTP ${c.ggt}` : "", c.alt != null ? `ALT ${c.alt}` : ""].filter(Boolean).join(" · ");
    if (name.includes("대장암")) return crc?.rr ? `평균의 ${crc.rr}배` : "";
    if (name.includes("인슐린")) return c.fbg != null ? `공복혈당 ${c.fbg}` : "";
    return "";
  };
  const chain: DietResult["chain"] = [];
  if (wc === "HIGH" || bc === "OBESE") {
    chain.push({ title: bc === "OBESE" && wc === "HIGH" ? "전신 지방 + 내장지방 증가" : wc === "HIGH" ? "내장지방 증가" : "전신 체지방 증가", evidence: [f.bmi != null ? `BMI ${f.bmi}` : "", c.waist != null ? `허리 ${c.waist}cm` : ""].filter(Boolean).join(" · "), tone: "warn" });
    chain.push({ title: "인슐린 저항성", evidence: c.fbg != null ? `공복혈당 ${c.fbg}` : "", tone: "warn" });
    if (mets && (mets.metsCount ?? 0) >= 3) chain.push({ title: "대사증후군", evidence: `${mets.metsCount}개 기준 해당`, tone: "risk" });
  }
  const icons: Record<string, string> = { 고혈압: "heart", 지방간: "liver", 대장암: "colon", 대사증후군: "scale" };
  const diseases = bt.diseases.filter((d) => !d.name.includes("대사증후군") || !chain.some((x) => x.title === "대사증후군"))
    .map((d) => ({ name: d.name, evidence: evidenceFor(d.name) || d.why, icon: Object.entries(icons).find(([kk]) => d.name.includes(kk))?.[1] ?? "dot" }))
    .filter((d) => !d.name.includes("대장암") || (crc?.rr ?? 0) > 1);

  const basis = `판정 근거: ${f.bmi != null ? `BMI ${f.bmi} (${bc === "OBESE" ? "25 이상" : bc === "OVER" ? "23~24.9" : bc === "UNDER" ? "18.5 미만" : "18.5~22.9"})` : ""}${c.waist != null ? ` · 허리 ${c.waist}cm (${M ? "남" : "여"} ${waistCut} ${wc === "HIGH" ? "이상" : "미만"})` : ""}`;
  const citationIds = [...new Set(["DIET-KSSO", "DIET-KSSO2", ...tags.map((t) => t.citation).filter((x): x is string => !!x)])];

  return {
    bodyType: { code: bt.code, name: bt.name, description: bt.description, direction: bt.direction, bmiClass: bc, waistClass: wc, messageStyle: bt.messageStyle },
    grid: k.bodyTypes.map((b) => ({ code: b.code, name: b.name, bmiClass: b.bmiClass, waistClass: b.waistClass, active: b.code === bt.code })),
    metrics: { bmi: f.bmi, waist: c.waist ?? null, whr: f.whr, height: c.height ?? null, weight: c.weight ?? null },
    basis, chain, diseases,
    targets: { kcal, stdWeight, weightGoal, weightGoalText, waistGoal, sodiumMax, fiberMin, proteinPerKgMax },
    plate: bt.plate, tags: tags.map((t) => ({ code: t.code, name: t.name, priority: t.priority })),
    primary: { code: primary.code, name: primary.name, line: primary.line },
    secondary: secondary.map((s) => ({ code: s.code, name: s.name, line: s.line })),
    dietName, prescriptions, library, meals, mealSource, notices, citationIds,
  };
}
