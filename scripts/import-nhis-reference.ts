/**
 * 입체적 건강분석 MVP 의 생체나이 기준표(국민건강보험공단 한국인 참조표준 곡선)를
 * 알파에이지 KDM 기준값(IndicatorNorm)으로 변환합니다.
 *
 *   npx tsx scripts/import-nhis-reference.ts <MVP 저장소 경로>
 *   → prisma/seed-data/nhis-norms.json (시드가 이 파일이 있으면 임시값 대신 사용)
 *
 * 변환 규칙
 *  - μ (5세 구간 평균) : 구간 중앙 나이에서 곡선 보간. LOG 지표(중성지방·간수치)는 기하평균
 *  - s (잔차 SD)      : 같은 나이 안의 표준편차 = 곡선의 spread. LOG 지표는 μ·ln(기하SD) 로 선형 근사
 *  - b (나이 1세당)    : 유효 기울기 = s ÷ yearsPerSd (MVP 와 같은 환산: 표준편차 1 = yearsPerSd 세).
 *                       단면 회귀 기울기(25~75세, 표본 수 가중)는 남성에서 거의 0(약 복용자로 고령 평균이 평평해짐)이라
 *                       KDM Δ 가 모두 ±5세에 걸리고 가중치가 0에 가까워지므로 쓰지 않고, 참고값(regressionSlope)으로만 남깁니다.
 *  - 공단 원자료가 있는 지표는 provisional=false, MVP 초안값(DRAFT)은 provisional=true
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

const mvp = process.argv[2];
if (!mvp) throw new Error("MVP 저장소 경로를 넘겨 주세요.");

type Curve = { ages: readonly number[]; mean: readonly number[]; spread: readonly number[]; n?: readonly number[]; source: "NHIS" | "DRAFT" };
type Ref = { direction: "HIGHER_WORSE" | "LOWER_WORSE"; scale: "NORMAL" | "LOG"; yearsPerSd: number; curves: { MALE: Curve; FEMALE: Curve } };

const MAP: Record<string, string> = {
  WAIST: "waist", SBP: "sbp", DBP: "dbp", FASTING_GLUCOSE: "fbg", TRIGLYCERIDE: "tg", HDL: "hdl", LDL: "ldl",
  AST: "ast", ALT: "alt", GGT: "ggt", EGFR: "egfr",
};

function interp(ages: readonly number[], v: readonly number[], a: number) {
  if (a <= ages[0]) return v[0];
  if (a >= ages[ages.length - 1]) return v[v.length - 1];
  let i = 0;
  while (a > ages[i + 1]) i++;
  const t = (a - ages[i]) / (ages[i + 1] - ages[i]);
  return v[i] + (v[i + 1] - v[i]) * t;
}

/** 25~75세 구간 가중 최소제곱 기울기 */
function slope(c: Curve) {
  const pts = c.ages.map((a, i) => ({ a, y: c.mean[i], w: c.n?.[i] ?? 1 })).filter((p) => p.a >= 25 && p.a <= 75);
  if (c.source === "DRAFT" && pts.length < 3) {
    // 10세 간격 초안: 25~75 사이 점을 1세 단위로 보간해 회귀
    pts.length = 0;
    for (let a = 25; a <= 75; a++) pts.push({ a, y: interp(c.ages, c.mean, a), w: 1 });
  }
  const W = pts.reduce((s, p) => s + p.w, 0);
  const ma = pts.reduce((s, p) => s + p.w * p.a, 0) / W, my = pts.reduce((s, p) => s + p.w * p.y, 0) / W;
  const sxy = pts.reduce((s, p) => s + p.w * (p.a - ma) * (p.y - my), 0), sxx = pts.reduce((s, p) => s + p.w * (p.a - ma) ** 2, 0);
  return sxy / sxx;
}

async function main() {
  const mod = (await import(path.resolve(mvp, "src/domain/bio-age/rules/reference.ts"))) as { references: Record<string, Ref> };
  const gen = (await import(path.resolve(mvp, "src/domain/bio-age/rules/nhis-reference.generated.ts"))) as { NHIS_REFERENCE: { source: string } | null };
  const rows: unknown[] = [];
  for (const [code, mine] of Object.entries(MAP)) {
    const ref = mod.references[code];
    if (!ref) continue;
    for (const [sexKey, sex] of [["MALE", "M"], ["FEMALE", "F"]] as const) {
      const c = ref.curves[sexKey];
      const b = slope(c);
      for (let from = 20; from <= 80; from += 5) {
        const mid = from + 2;
        const mean = interp(c.ages, c.mean, mid);
        const spread = interp(c.ages, c.spread, mid);
        const sdLin = ref.scale === "LOG" ? mean * Math.log(spread) : spread;
        rows.push({
          indicatorCode: mine, sex, ageFrom: from, ageTo: from === 80 ? 120 : from + 4,
          mean: +mean.toFixed(3), sd: +sdLin.toFixed(3), slope: +((ref.direction === "LOWER_WORSE" ? -1 : 1) * sdLin / ref.yearsPerSd).toFixed(4), residualSd: +sdLin.toFixed(3),
          yearsPerSd: ref.yearsPerSd, regressionSlope: +b.toFixed(4),
          provisional: c.source !== "NHIS",
          source: c.source === "NHIS" ? `${gen.NHIS_REFERENCE?.source ?? "국민건강보험공단"} (입체적 건강분석 MVP 기준표)` : "입체적 건강분석 MVP 초안값(KNHANES·통계연보 요약) — 원자료로 교체 필요",
          scale: ref.scale, logSd: ref.scale === "LOG" ? +Math.log(spread).toFixed(4) : null,
        });
      }
    }
  }
  const out = path.join(__dirname, "../prisma/seed-data/nhis-norms.json");
  writeFileSync(out, JSON.stringify(rows, null, 0));
  console.log(`wrote ${rows.length} rows → ${out}`);
}
main();
