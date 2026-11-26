/**
 * 국민건강보험공단 한국인 참조표준 곡선(성별·연령별 평균·표준편차) → 알파에이지 기준값(IndicatorNorm)
 *
 *   npx tsx scripts/import-nhis-reference.ts <곡선 정의가 있는 저장소 경로>
 *   → prisma/seed-data/nhis-norms.json (시드가 이 파일이 있으면 해당 지표에 사용)
 *
 * 곡선 정의는 `src/domain/bio-age/rules/reference.ts` 의 `references`
 * ({ scale, curves: { MALE|FEMALE: { ages, mean, spread, source } } }) 형식을 읽습니다.
 *
 * 변환: 5세 구간 중앙 나이에서 곡선을 보간해
 *  - NORMAL 지표: mean = 산술 평균, sd = 표준편차
 *  - LOG 지표(중성지방·간수치): mean = 기하평균, sd = 기하표준편차(배수)
 * 공단 원자료 곡선은 provisional=false, 원자료가 없어 초안값(DRAFT)인 곡선은 provisional=true.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

const repo = process.argv[2];
if (!repo) throw new Error("곡선 정의가 있는 저장소 경로를 넘겨 주세요.");

type Curve = { ages: readonly number[]; mean: readonly number[]; spread: readonly number[]; source: "NHIS" | "DRAFT" };
type Ref = { scale: "NORMAL" | "LOG"; curves: { MALE: Curve; FEMALE: Curve } };

const MAP: Record<string, string> = {
  WAIST: "waist", SBP: "sbp", DBP: "dbp", FASTING_GLUCOSE: "fbg", TRIGLYCERIDE: "tg", HDL: "hdl", LDL: "ldl",
  TOTAL_CHOLESTEROL: "totalChol", AST: "ast", ALT: "alt", GGT: "ggt", EGFR: "egfr",
};

function interp(ages: readonly number[], v: readonly number[], a: number) {
  if (a <= ages[0]) return v[0];
  if (a >= ages[ages.length - 1]) return v[v.length - 1];
  let i = 0;
  while (a > ages[i + 1]) i++;
  const t = (a - ages[i]) / (ages[i + 1] - ages[i]);
  return v[i] + (v[i + 1] - v[i]) * t;
}

async function main() {
  const mod = (await import(path.resolve(repo, "src/domain/bio-age/rules/reference.ts"))) as { references: Record<string, Ref> };
  const gen = (await import(path.resolve(repo, "src/domain/bio-age/rules/nhis-reference.generated.ts"))) as { NHIS_REFERENCE: { source: string } | null };
  const rows: unknown[] = [];
  for (const [code, mine] of Object.entries(MAP)) {
    const ref = mod.references[code];
    if (!ref) continue;
    for (const [sexKey, sex] of [["MALE", "M"], ["FEMALE", "F"]] as const) {
      const c = ref.curves[sexKey];
      for (let from = 20; from <= 80; from += 5) {
        const mid = from + 2;
        rows.push({
          indicatorCode: mine, sex, ageFrom: from, ageTo: from === 80 ? 120 : from + 4, scale: ref.scale,
          mean: +interp(c.ages, c.mean, mid).toFixed(3), sd: +interp(c.ages, c.spread, mid).toFixed(4),
          provisional: c.source !== "NHIS",
          source: c.source === "NHIS" ? gen.NHIS_REFERENCE?.source ?? "국민건강보험공단 한국인 참조표준" : "초안값(국민건강영양조사·통계연보 요약) — 원자료로 교체 필요",
        });
      }
    }
  }
  const out = path.join(__dirname, "../prisma/seed-data/nhis-norms.json");
  writeFileSync(out, JSON.stringify(rows));
  console.log(`wrote ${rows.length} rows → ${out}`);
}
main();
