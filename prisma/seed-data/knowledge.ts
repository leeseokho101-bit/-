/**
 * 알파에이지 설정표 (DB 시드)
 *
 * 출처: 업로드 문서
 *  - 「생체나이·질환별 위험나이 산출 로직」 (BIO)
 *  - 「국가검진 기반 암 위험도 예측 설계안」 (CAN)
 *  - 「체형·질환 맞춤 식단 추천 로직과 도시락 연계」 (DIET)
 *  - 결과지 v5 시안 (문구·블록)
 *
 * provisional: true  → 문서가 "기준 인구로 보정 필요 / 원문 표에서 옮겨야 함 / 제안값"으로 남겨 둔 값.
 *   지금은 동작 확인용 임시값이며, 국민건강영양조사·공단 표본코호트·원문 논문 표로 교체해야 합니다.
 *   (결과지에는 임시값이 쓰였을 때 각주가 붙습니다.)
 */

const LN2 = Math.log(2);

// ───────────────────────── 생체나이 지표 ─────────────────────────

type Band = { label: string; max?: number; level: "ok" | "warn" | "risk" | "mid" };

export const indicators: {
  code: string; name: string; subName?: string; unit: string; domain: string;
  direction: number; inComposite: boolean; bands: Band[] | { M: Band[]; F: Band[] }; sortOrder: number; note?: string;
}[] = [
  { code: "bmi", name: "체질량지수", subName: "BMI", unit: "kg/m²", domain: "BODY", direction: 0, inComposite: true, sortOrder: 1,
    note: "18.5~22.9는 0세, 벗어난 쪽만 가산 (저체중도 감점)",
    bands: [{ label: "저체중", max: 18.4, level: "warn" }, { label: "정상", max: 22.9, level: "ok" }, { label: "과체중", max: 24.9, level: "warn" }, { label: "비만", level: "risk" }] },
  { code: "waist", name: "허리둘레", unit: "cm", domain: "BODY", direction: 1, inComposite: true, sortOrder: 2,
    bands: { M: [{ label: "정상", max: 89.9, level: "ok" }, { label: "복부비만", level: "risk" }], F: [{ label: "정상", max: 84.9, level: "ok" }, { label: "복부비만", level: "risk" }] } },
  { code: "sbp", name: "수축기 혈압", unit: "mmHg", domain: "VASCULAR", direction: 1, inComposite: true, sortOrder: 3,
    note: "복약 중이면 측정값 그대로 사용",
    bands: [{ label: "정상", max: 119, level: "ok" }, { label: "전단계", max: 139, level: "warn" }, { label: "1기", max: 159, level: "risk" }, { label: "2기", level: "risk" }] },
  { code: "dbp", name: "이완기 혈압", unit: "mmHg", domain: "VASCULAR", direction: 1, inComposite: true, sortOrder: 4,
    bands: [{ label: "정상", max: 79, level: "ok" }, { label: "전단계", max: 89, level: "warn" }, { label: "1기", max: 99, level: "risk" }, { label: "2기", level: "risk" }] },
  { code: "tg", name: "중성지방", unit: "mg/dL", domain: "VASCULAR", direction: 1, inComposite: true, sortOrder: 5,
    bands: [{ label: "정상", max: 149, level: "ok" }, { label: "경계", max: 199, level: "warn" }, { label: "높음", level: "risk" }] },
  { code: "hdl", name: "HDL 콜레스테롤", subName: "좋은 콜레스테롤", unit: "mg/dL", domain: "VASCULAR", direction: -1, inComposite: true, sortOrder: 6,
    bands: [{ label: "낮음", max: 39, level: "risk" }, { label: "보통", max: 59, level: "warn" }, { label: "좋음", level: "ok" }] },
  { code: "ldl", name: "LDL 콜레스테롤", subName: "나쁜 콜레스테롤", unit: "mg/dL", domain: "VASCULAR", direction: 1, inComposite: true, sortOrder: 7,
    note: "남성은 고령에서 나이에 따라 낮아지는 경향 → 남성은 종합 산출에서 제외하고 표시만",
    bands: [{ label: "정상", max: 129, level: "ok" }, { label: "경계", max: 159, level: "warn" }, { label: "높음", level: "risk" }] },
  { code: "fbg", name: "공복혈당", unit: "mg/dL", domain: "VASCULAR", direction: 1, inComposite: true, sortOrder: 8,
    bands: [{ label: "정상", max: 99, level: "ok" }, { label: "공복장애", max: 125, level: "warn" }, { label: "당뇨 범위", level: "risk" }] },
  { code: "ast", name: "AST", subName: "GOT", unit: "IU/L", domain: "LIVER", direction: 1, inComposite: true, sortOrder: 9,
    bands: [{ label: "정상", max: 40, level: "ok" }, { label: "높음", level: "risk" }] },
  { code: "alt", name: "ALT", subName: "GPT", unit: "IU/L", domain: "LIVER", direction: 1, inComposite: true, sortOrder: 10,
    bands: [{ label: "정상", max: 35, level: "ok" }, { label: "높음", level: "risk" }] },
  { code: "ggt", name: "감마GTP", unit: "IU/L", domain: "LIVER", direction: 1, inComposite: true, sortOrder: 11,
    bands: { M: [{ label: "정상", max: 63, level: "ok" }, { label: "높음", level: "risk" }], F: [{ label: "정상", max: 35, level: "ok" }, { label: "높음", level: "risk" }] } },
  { code: "creatinine", name: "혈청 크레아티닌", unit: "mg/dL", domain: "KIDNEY", direction: 1, inComposite: true, sortOrder: 12,
    bands: [{ label: "정상", max: 1.5, level: "ok" }, { label: "높음", level: "risk" }] },
  { code: "egfr", name: "사구체여과율", subName: "eGFR", unit: "mL/min", domain: "KIDNEY", direction: -1, inComposite: true, sortOrder: 13,
    bands: [{ label: "감소", max: 59, level: "risk" }, { label: "경계", max: 89, level: "warn" }, { label: "정상", level: "ok" }] },
  { code: "urineProtein", name: "요단백", unit: "", domain: "KIDNEY", direction: 0, inComposite: true, sortOrder: 14,
    note: "범주형: 음성 0세, 약양성 +1세, 양성 +3세 (제안값, 기준 인구로 보정 필요)",
    bands: [{ label: "음성", level: "ok" }, { label: "약양성", level: "warn" }, { label: "양성", level: "risk" }] },
];

/**
 * 성별 기준값 — 40세 기준 평균(m40), 나이 1세당 기울기(b), 집단 SD(sd), 회귀 잔차 SD(s).
 * 5세 구간 평균 = m40 + b × (구간 중앙 나이 − 40).
 * ⚠ 임시값. 국민건강영양조사 또는 공단 표본코호트로 성별·5세 구간 회귀를 돌려 교체하세요.
 */
const normParams: Record<string, { M: number[]; F: number[] }> = {
  //            m40,   b,      sd,    s
  bmi:        { M: [24.6, 0.02, 3.2, 3.1], F: [22.8, 0.06, 3.3, 3.2] },
  waist:      { M: [86, 0.15, 8.5, 8.2], F: [77, 0.3, 8.6, 8.0] },
  sbp:        { M: [121, 0.45, 14, 13], F: [113, 0.65, 15, 13] },
  dbp:        { M: [79, 0.1, 10, 10], F: [73, 0.2, 9.5, 9.2] },
  tg:         { M: [155, 0.4, 100, 96], F: [100, 1.2, 62, 57] },
  hdl:        { M: [47, -0.05, 11, 11], F: [56, -0.1, 13, 13] },
  ldl:        { M: [121, -0.15, 33, 33], F: [112, 0.9, 31, 29] },
  fbg:        { M: [100, 0.35, 22, 21], F: [94, 0.4, 18, 17] },
  ast:        { M: [26, 0.05, 12, 12], F: [21, 0.12, 9, 9] },
  alt:        { M: [30, -0.15, 19, 19], F: [18, 0.1, 12, 12] },
  ggt:        { M: [45, 0.1, 50, 50], F: [20, 0.3, 20, 19] },
  creatinine: { M: [0.98, 0.003, 0.17, 0.16], F: [0.72, 0.002, 0.13, 0.12] },
  egfr:       { M: [95, -0.8, 14, 12], F: [100, -0.85, 14, 12] },
};

export type NormRow = { indicatorCode: string; sex: string; ageFrom: number; ageTo: number; mean: number; sd: number; slope: number; residualSd: number; provisional: boolean; source: string };
export const indicatorNorms: NormRow[] = Object.entries(normParams).flatMap(([code, bySex]) =>
  (["M", "F"] as const).flatMap((sex) => {
    const [m40, b, sd, s] = bySex[sex];
    const rows = [];
    for (let from = 20; from <= 80; from += 5) {
      const mid = from + 2;
      rows.push({
        indicatorCode: code, sex, ageFrom: from, ageTo: from === 80 ? 120 : from + 4,
        mean: +(m40 + b * (mid - 40)).toFixed(3), sd, slope: b, residualSd: s,
        provisional: true, source: "임시값 — 국민건강영양조사/공단 표본코호트로 교체 필요",
      });
    }
    return rows;
  }),
);

// ───────────────────────── 운영 파라미터 ─────────────────────────

export const settings = [
  { key: "kdm.indicatorClip", value: 5, description: "지표별 생체나이 제한 ±5세", provisional: false },
  { key: "kdm.compositeClip", value: 10, description: "종합·영역 생체나이 제한 ±10세", provisional: false },
  { key: "kdm.sBA", value: { M: 8, F: 8 }, description: "KDM 실제나이 항 s_BA (성별) — 기준 인구에서 추정", provisional: true },
  { key: "kdm.urineProteinYears", value: { NEG: 0, TRACE: 1, POS: 3 }, description: "요단백 범주별 가산 (제안값)", provisional: true },
  { key: "kdm.urineProteinWeight", value: 0.002, description: "요단백 KDM 가중치 (제안값)", provisional: true },
  { key: "kdm.bmiNormalBand", value: [18.5, 22.9], description: "BMI 0세 구간", provisional: false },
  { key: "kdm.bmiYearsPerUnit", value: 0.6, description: "BMI 정상구간 이탈 1 kg/m²당 나이 환산 (제안값)", provisional: true },
  { key: "kdm.rankSd", value: 3, description: "동일 성·연령 내 (생체나이−실제나이) 분포 SD — 100명 중 순위 계산용", provisional: true },
  { key: "disease.riskClip", value: 10, description: "질환별 위험나이 제한 ±10세", provisional: false },
  { key: "mets.g", value: { M: 0.15, F: 0.15 }, description: "나이 1세당 MetS-Z 증가량 g — 한국인 모델[BIO-4]로 재추정", provisional: true },
  { key: "mets.logTgSd", value: { M: 0.55, F: 0.5 }, description: "ln(중성지방) 집단 SD", provisional: true },
  { key: "cancer.levels", value: [{ max: 0.8, label: "낮음", level: "ok" }, { max: 0.95, label: "다소 낮음", level: "ok" }, { max: 1.2, label: "평균", level: "mid" }, { max: 2, label: "다소 높음", level: "warn" }, { label: "높음", level: "risk" }], description: "상대위험 5단계 표시 구간", provisional: true },
  { key: "cancer.ggtHigh", value: { M: 77, F: 35 }, description: "γ-GTP 최고 구간 하한 (KCPS 5분위 최상위 근사, 원문 확인 필요)", provisional: true },
  { key: "cancer.minAge", value: 40, description: "암 위험도 대상 연령 (40세 이상)", provisional: false },
  { key: "priority.weights", value: { diseaseYears: 0.5, cancerLnRR: 2.0, indicatorYears: 0.35, uncontrolled: 2.2 }, description: "가장 먼저 챙길 3가지 점수 환산 (위험이 큰 순서)", provisional: true },
  { key: "priority.riskThreshold", value: 1.0, description: "이 점수 이상이면 '위험' 항목, 없으면 중요 순위로 대체", provisional: true },
  { key: "diet.mealSplit", value: { BREAKFAST: 0.25, LUNCH: 0.35, DINNER: 0.3, SNACK: 0.1 }, description: "끼니 비율 25/35/30/10 (운영 제안값)", provisional: true },
  { key: "diet.kcalFloor", value: { M: 1500, F: 1200 }, description: "열량 하한 (제안값)", provisional: true },
  { key: "diet.mealSugarMax", value: 10, description: "끼니 당류 상한 g (제안값)", provisional: true },
  { key: "cost.nationalAvg", value: { 2023: 2050000, 2024: 2150000, 2025: 2260000, 2026: 2370000 }, description: "전 국민 1인당 연 진료비 (임시값, 건강보험통계연보로 교체)", provisional: true },
  { key: "cost.growth", value: 0.05, description: "진료비 연 증가율", provisional: true },
  { key: "cost.selfPayRate", value: 0.32, description: "본인부담 추정 비율", provisional: true },
];

// ───────────────────────── 질환별 위험나이 ─────────────────────────

export const diseases = [
  { code: "METS", name: "대사증후군", method: "METS_Z", betaAge: null, bodyPart: "ABDOMEN", provisional: true, citationIds: "BIO-4,BIO-5,BIO-6", sortOrder: 1 },
  { code: "DEMENTIA", name: "치매", method: "HR", betaAge: LN2 / 5, bodyPart: "BRAIN", provisional: true, citationIds: "BIO-7,BIO-8,BIO-9,BIO-15", sortOrder: 2 },
  { code: "STROKE", name: "뇌혈관질환", method: "HR", betaAge: LN2 / 10, bodyPart: "BRAIN", provisional: true, citationIds: "BIO-10,BIO-11,BIO-16", sortOrder: 3 },
  { code: "CVD", name: "심혈관질환", method: "MAX_OF", maxOf: "STROKE,CHD", bodyPart: "HEART", provisional: true, citationIds: "BIO-11,BIO-12,BIO-13", sortOrder: 4 },
  { code: "CHD", name: "관상동맥질환", method: "HR", betaAge: LN2 / 8, bodyPart: "HEART", provisional: true, citationIds: "BIO-10,BIO-12", sortOrder: 5 },
];

export const diseaseFactors = [
  // 대사증후군: MetS-Z 5요소 (λ = 성별 적재치, 한국인 모델로 재추정 전까지 동일 가중 임시값)
  { diseaseCode: "METS", factorCode: "waist", label: "허리둘레", kind: "METS_Z", loading: 0.2, provisional: true, citationIds: "BIO-5", advice: "허리 2cm 줄이기부터" },
  { diseaseCode: "METS", factorCode: "sbp", label: "수축기 혈압", kind: "METS_Z", loading: 0.2, provisional: true, citationIds: "BIO-5", advice: "혈압 130/85 미만" },
  { diseaseCode: "METS", factorCode: "tg", label: "중성지방", kind: "METS_Z", loading: 0.2, provisional: true, citationIds: "BIO-5", advice: "술·단순당 줄이기" },
  { diseaseCode: "METS", factorCode: "hdl", label: "HDL", kind: "METS_Z", loading: 0.2, provisional: true, citationIds: "BIO-5", advice: "걷기·좋은 지방" },
  { diseaseCode: "METS", factorCode: "fbg", label: "공복혈당", kind: "METS_Z", loading: 0.2, provisional: true, citationIds: "BIO-5", advice: "단 음료 끊기" },

  // 치매: Lancet 2024 위원회 위험비 (문서 표 그대로), β_age = ln2/5
  { diseaseCode: "DEMENTIA", factorCode: "DIABETES", label: "당뇨", kind: "BINARY", hr: 1.7, threshold: "공복혈당 126 이상 또는 당뇨 진단", modifiable: false, citationIds: "BIO-7", advice: "혈당 목표 범위 유지" },
  { diseaseCode: "DEMENTIA", factorCode: "LDL_GT116", label: "LDL 콜레스테롤", kind: "BINARY", hr: 1.33, threshold: "116 mg/dL 초과", targetValue: 116, citationIds: "BIO-7", advice: "LDL 116 이하" },
  { diseaseCode: "DEMENTIA", factorCode: "OBESITY_BMI30", label: "비만", kind: "BINARY", hr: 1.3, threshold: "BMI 30 이상", citationIds: "BIO-7", advice: "BMI 30 미만" },
  { diseaseCode: "DEMENTIA", factorCode: "SMOKING_CURRENT", label: "흡연", kind: "BINARY", hr: 1.3, threshold: "현재 흡연", citationIds: "BIO-7", advice: "담배 끊기" },
  { diseaseCode: "DEMENTIA", factorCode: "HTN_140", label: "고혈압", kind: "BINARY", hr: 1.2, threshold: "수축기 140 이상 또는 고혈압 진단", targetValue: 140, citationIds: "BIO-7,BIO-8", advice: "혈압 140 미만" },
  { diseaseCode: "DEMENTIA", factorCode: "ALCOHOL_GT168", label: "과음", kind: "BINARY", hr: 1.2, threshold: "주 알코올 168 g 초과", citationIds: "BIO-7", advice: "술은 주 1회 이하" },
  { diseaseCode: "DEMENTIA", factorCode: "INACTIVE", label: "운동 부족", kind: "BINARY", hr: 1.2, threshold: "주 150분 미만 중강도 활동", citationIds: "BIO-7", advice: "하루 30분 걷기" },

  // 뇌혈관(KSRP) — 수축기 20 mmHg당 2배[BIO-10]; 그 외 β 는 원문 표에서 옮기기 전 임시값
  { diseaseCode: "STROKE", factorCode: "sbp", label: "수축기 혈압", kind: "CONTINUOUS", hr: 2.0, perUnit: 20, refValue: 120, targetValue: 120, citationIds: "BIO-10,BIO-11", advice: "혈압 140/90 미만 유지" },
  { diseaseCode: "STROKE", factorCode: "DIABETES", label: "당뇨", kind: "BINARY", hr: 1.8, modifiable: false, provisional: true, citationIds: "BIO-11", advice: "혈당 목표 범위 유지" },
  { diseaseCode: "STROKE", factorCode: "SMOKING_CURRENT", label: "흡연", kind: "BINARY", hr: 1.7, provisional: true, citationIds: "BIO-11", advice: "담배 끊기" },
  { diseaseCode: "STROKE", factorCode: "totalChol", label: "총콜레스테롤", kind: "CONTINUOUS", hr: 1.1, perUnit: 40, refValue: 200, targetValue: 200, provisional: true, citationIds: "BIO-11", advice: "총콜레스테롤 200 미만" },

  // 관상동맥(Korean Heart Study 최적 모델) — SBP 외 β 임시값
  { diseaseCode: "CHD", factorCode: "sbp", label: "수축기 혈압", kind: "CONTINUOUS", hr: 2.0, perUnit: 20, refValue: 120, targetValue: 120, citationIds: "BIO-10,BIO-12", advice: "혈압 140/90 미만 유지" },
  { diseaseCode: "CHD", factorCode: "ldl", label: "LDL 콜레스테롤", kind: "CONTINUOUS", hr: 1.4, perUnit: 40, refValue: 100, targetValue: 100, provisional: true, citationIds: "BIO-12", advice: "LDL 100 미만" },
  { diseaseCode: "CHD", factorCode: "hdl", label: "HDL 콜레스테롤", kind: "CONTINUOUS", hr: 1.2, perUnit: -10, refValue: 60, targetValue: 60, provisional: true, citationIds: "BIO-12", advice: "걷기로 HDL 올리기" },
  { diseaseCode: "CHD", factorCode: "tg", label: "중성지방", kind: "CONTINUOUS", hr: 1.1, perUnit: 100, refValue: 150, targetValue: 150, provisional: true, citationIds: "BIO-12", advice: "중성지방 150 미만" },
  { diseaseCode: "CHD", factorCode: "DIABETES", label: "당뇨", kind: "BINARY", hr: 2.0, modifiable: false, provisional: true, citationIds: "BIO-12", advice: "혈당 목표 범위 유지" },
  { diseaseCode: "CHD", factorCode: "SMOKING_CURRENT", label: "흡연", kind: "BINARY", hr: 2.0, provisional: true, citationIds: "BIO-12", advice: "담배 끊기" },
];

// ───────────────────────── 위험요인 사전 ─────────────────────────

export const riskFactors = [
  { code: "SMOKING_CURRENT", label: "흡연", group: "LIFESTYLE", icon: "smoke" },
  { code: "SMOKING_HEAVY", label: "하루 1갑 초과 흡연", shortLabel: "흡연", group: "LIFESTYLE", icon: "smoke" },
  { code: "ALCOHOL_HEAVY", label: "음주", group: "LIFESTYLE", icon: "glass" },
  { code: "ALCOHOL_GT168", label: "과음 (주 168g 초과)", shortLabel: "과음", group: "LIFESTYLE", icon: "glass" },
  { code: "ALCOHOL_ANY", label: "음주", group: "LIFESTYLE", icon: "glass" },
  { code: "FLUSHING_DRINKER", label: "음주 시 안면홍조", shortLabel: "안면홍조", group: "LIFESTYLE", icon: "glass" },
  { code: "INACTIVE", label: "운동 부족", group: "LIFESTYLE", icon: "walk" },
  { code: "OBESITY_BMI25", label: "비만", group: "LAB", icon: "scale" },
  { code: "OBESITY_BMI30", label: "고도비만 (BMI 30↑)", shortLabel: "비만", group: "LAB", icon: "scale" },
  { code: "ABD_OBESITY", label: "복부비만", group: "LAB", icon: "scale" },
  { code: "POSTMENO_OBESITY", label: "폐경 후 비만", shortLabel: "비만", group: "FEMALE", icon: "scale" },
  { code: "DIABETES", label: "당뇨", group: "LAB", icon: "drop" },
  { code: "FBG_126", label: "당뇨 (공복혈당 126↑)", shortLabel: "당뇨", group: "LAB", icon: "drop" },
  { code: "FBG_140", label: "공복혈당 140↑", shortLabel: "고혈당", group: "LAB", icon: "drop" },
  { code: "HTN_140", label: "고혈압", group: "LAB", icon: "heart" },
  { code: "LDL_GT116", label: "LDL 높음", group: "LAB", icon: "drop" },
  { code: "GGT_HIGH", label: "감마GTP 높음", group: "LAB", icon: "liver" },
  { code: "LOW_HB", label: "빈혈", group: "LAB", icon: "drop" },
  { code: "HBSAG_POS", label: "B형간염", group: "HISTORY", icon: "liver", modifiable: false },
  { code: "HCV_POS", label: "C형간염", group: "HISTORY", icon: "liver", modifiable: false },
  { code: "LIVER_DISEASE", label: "간경변·지방간", group: "HISTORY", icon: "liver" },
  { code: "HPYLORI_UNTREATED", label: "헬리코박터", group: "HISTORY", icon: "stomach" },
  { code: "HPYLORI_TREATED", label: "헬리코박터(제균)", group: "HISTORY", icon: "stomach" },
  { code: "ATROPHIC", label: "위축성위염·장상피화생", shortLabel: "위축성위염", group: "HISTORY", icon: "stomach", modifiable: false },
  { code: "POLYP", label: "대장 용종", group: "HISTORY", icon: "colon", modifiable: false },
  { code: "SALTY", label: "짠 음식", group: "LIFESTYLE", icon: "salt" },
  { code: "CHARRED", label: "탄 음식", group: "LIFESTYLE", icon: "fire" },
  { code: "PROCESSED_MEAT", label: "가공육", group: "LIFESTYLE", icon: "meat" },
  { code: "RED_MEAT", label: "적색육", group: "LIFESTYLE", icon: "meat" },
  { code: "LOW_FIBER", label: "섬유질 부족", group: "LIFESTYLE", icon: "leaf" },
  { code: "FHX_STOMACH", label: "가족력", group: "FAMILY", modifiable: false },
  { code: "FHX_COLORECTAL", label: "가족력", group: "FAMILY", modifiable: false },
  { code: "FHX_LIVER", label: "가족력", group: "FAMILY", modifiable: false },
  { code: "FHX_LUNG", label: "가족력", group: "FAMILY", modifiable: false },
  { code: "FHX_BREAST", label: "가족력", group: "FAMILY", modifiable: false },
  { code: "MENARCHE_EARLY", label: "이른 초경", group: "FEMALE", modifiable: false },
  { code: "MENOPAUSE_LATE", label: "늦은 폐경", group: "FEMALE", modifiable: false },
  { code: "NULLIPAROUS_LATE", label: "출산 경험 없음·늦은 첫 출산", shortLabel: "출산력", group: "FEMALE", modifiable: false },
  { code: "NO_BREASTFEED", label: "모유수유 안 함", shortLabel: "수유", group: "FEMALE", modifiable: false },
  { code: "HRT_5Y", label: "호르몬제 5년 이상", shortLabel: "호르몬제", group: "FEMALE" },
];

// ───────────────────────── 암 ─────────────────────────
// 남: 폐·간·위·대장·식도·췌장 (A) / 신장·방광 (B) / 전립선·갑상선 제외
// 여: 유방·대장·위·간·췌장 (A) / 폐·자궁내막 (B) / 자궁경부·난소·갑상선 제외

export const cancers = [
  { code: "STOMACH", name: "위암", sexes: "MF", gradeM: "A", gradeF: "A", period: "향후 10년", sortOrder: 1, icon: "stomach",
    symptoms: "초기엔 증상이 없는 경우가 많음. 속쓰림, 소화불량, 체중 감소",
    lowerTips: "짠 음식·탄 음식 줄이기, 헬리코박터 검사·제균, 신선한 채소·과일",
    foods: "브로콜리, 양배추, 마늘", screening: "위내시경",
    screeningRule: { base: { from: 40, label: "2년마다 (기본)" }, high: { label: "매년 권장 (위험 2배 이상)" } },
    citationIds: "CAN-3,CAN-10,CAN-8" },
  { code: "COLORECTAL", name: "대장암", sexes: "MF", gradeM: "A", gradeF: "A", period: "향후 5년", sortOrder: 2, icon: "colon",
    symptoms: "배변 습관 변화, 혈변, 가늘어진 변, 복부 불편감",
    lowerTips: "가공육·적색육 줄이기, 식이섬유 충분히, 매일 30분 걷기",
    foods: "통곡물, 콩, 사과, 고구마", screening: "대장내시경",
    screeningRule: { base: { from: 50, label: "50세부터 분변잠혈 매년 (기본)" }, high: { label: "지금 상담" } },
    citationIds: "CAN-2,CAN-12,CAN-16" },
  { code: "LUNG", name: "폐암", sexes: "MF", gradeM: "A", gradeF: "B", period: "향후 8년", sortOrder: 3, icon: "lung",
    symptoms: "오래가는 기침, 피 섞인 가래, 숨참",
    lowerTips: "금연이 가장 확실한 예방, 간접흡연 피하기 · 보건소 금연클리닉(무료) 활용",
    foods: "토마토, 당근, 녹색 채소", screening: "저선량 흉부 CT",
    screeningRule: { base: { from: 54, to: 74, label: "54~74세 30갑년 흡연 시 2년마다" }, high: { label: "흡연자: 시기 상담" } },
    citationIds: "CAN-1,CAN-13" },
  { code: "LIVER", name: "간암", sexes: "MF", gradeM: "A", gradeF: "A", period: "향후 10년", sortOrder: 4, icon: "liver",
    symptoms: "초기 무증상. 오른쪽 윗배 통증, 황달, 체중 감소, 피로",
    lowerTips: "금주, B형·C형간염 검사와 치료, 지방간이면 체중 7~10% 감량",
    foods: "채소, 통곡물, 커피(블랙)", screening: "간 초음파 + 혈청 알파태아단백",
    screeningRule: { base: { from: 40, label: "고위험군(간염·간경변) 6개월마다" }, high: { label: "간 초음파 상담" } },
    citationIds: "CAN-5,CAN-6,CAN-8,CAN-15" },
  { code: "ESOPHAGUS", name: "식도암", sexes: "M", gradeM: "A", gradeF: "X", period: "향후 10년", sortOrder: 5, icon: "esophagus",
    symptoms: "삼킬 때 걸리는 느낌, 가슴 통증, 체중 감소",
    lowerTips: "금주(특히 안면홍조가 있으면), 금연, 뜨거운 음식 식혀 먹기",
    foods: "채소, 과일", screening: "위내시경 시 식도 함께 관찰",
    citationIds: "CAN-9,CAN-11,CAN-13" },
  { code: "PANCREAS", name: "췌장암", sexes: "MF", gradeM: "A", gradeF: "A", period: "향후 10년", sortOrder: 6, icon: "pancreas",
    symptoms: "복통과 체중 감소, 황달, 소화 장애, 당뇨가 갑자기 악화",
    lowerTips: "금연, 혈당·체중 관리, 고지방·고칼로리 음식 줄이기",
    foods: "시금치, 브로콜리, 통곡물", screening: "증상·고혈당 악화 시 의사 상담",
    citationIds: "CAN-4,CAN-7,CAN-15" },
  { code: "BREAST", name: "유방암", sexes: "F", gradeM: "X", gradeF: "A", period: "향후 5년", sortOrder: 7, icon: "breast",
    symptoms: "멍울, 유두 분비물, 피부 함몰",
    lowerTips: "절주, 폐경 후 체중 관리, 규칙적인 운동",
    foods: "채소, 콩, 통곡물", screening: "유방촬영",
    screeningRule: { base: { from: 40, label: "40세부터 2년마다 (기본)" }, high: { label: "의사와 주기 상담" } },
    citationIds: "CAN-14,CAN-15" },
  { code: "KIDNEY_BLADDER", name: "신장암·방광암", sexes: "M", gradeM: "B", gradeF: "X", sortOrder: 8, icon: "kidney",
    lowerTips: "금연, 적정 체중, 혈압 관리", citationIds: "CAN-12,CAN-13" },
  { code: "ENDOMETRIUM", name: "자궁내막암", sexes: "F", gradeM: "X", gradeF: "B", sortOrder: 9, icon: "uterus",
    lowerTips: "적정 체중, 혈당 관리", citationIds: "CAN-12" },
];

// 같은 접두어(SMOKING_, ALCOHOL_, OBESITY_, FBG_, HPYLORI_)는 한 암 안에서 가장 큰 값 하나만 적용
export const cancerFactors = [
  // 폐암
  { cancerCode: "LUNG", factorCode: "SMOKING_HEAVY", sex: "M", rr: 4.0, citationIds: "CAN-1", note: "하루 1갑 초과 현재 흡연자 약 4배" },
  { cancerCode: "LUNG", factorCode: "SMOKING_CURRENT", sex: "M", rr: 2.5, provisional: true, citationIds: "CAN-1,CAN-13" },
  { cancerCode: "LUNG", factorCode: "SMOKING_CURRENT", sex: "F", rr: 2.5, citationIds: "CAN-13", note: "현재 흡연 여성 폐암 사망 2.5배" },
  { cancerCode: "LUNG", factorCode: "FHX_LUNG", sex: "B", rr: 1.5, provisional: true, citationIds: "CAN-1" },
  { cancerCode: "LUNG", factorCode: "INACTIVE", sex: "M", rr: 1.1, provisional: true, citationIds: "CAN-1" },
  // 간암
  { cancerCode: "LIVER", factorCode: "HBSAG_POS", sex: "M", rr: 24.3, citationIds: "CAN-5", note: "B형간염 항원 양성 남성 간세포암 사망 24.3배" },
  { cancerCode: "LIVER", factorCode: "HBSAG_POS", sex: "F", rr: 54.4, citationIds: "CAN-5", note: "B형간염 항원 양성 여성 간세포암 사망 54.4배" },
  { cancerCode: "LIVER", factorCode: "HCV_POS", sex: "B", rr: 10, provisional: true, citationIds: "CAN-6" },
  { cancerCode: "LIVER", factorCode: "GGT_HIGH", sex: "M", rr: 6.67, citationIds: "CAN-8", note: "γ-GTP 최고 구간 HR 6.67" },
  { cancerCode: "LIVER", factorCode: "GGT_HIGH", sex: "F", rr: 7.57, citationIds: "CAN-8", note: "γ-GTP 최고 구간 HR 7.57" },
  { cancerCode: "LIVER", factorCode: "LIVER_DISEASE", sex: "B", rr: 2.0, provisional: true, citationIds: "CAN-6" },
  { cancerCode: "LIVER", factorCode: "FHX_LIVER", sex: "B", rr: 2.0, provisional: true, citationIds: "CAN-6" },
  { cancerCode: "LIVER", factorCode: "ALCOHOL_HEAVY", sex: "B", rr: 1.5, provisional: true, citationIds: "CAN-5" },
  { cancerCode: "LIVER", factorCode: "FBG_126", sex: "B", rr: 1.5, provisional: true, citationIds: "CAN-7" },
  { cancerCode: "LIVER", factorCode: "OBESITY_BMI30", sex: "F", rr: 1.39, citationIds: "CAN-15", note: "BMI 30 이상 여성 HR 1.39" },
  // 위암
  { cancerCode: "STOMACH", factorCode: "HPYLORI_UNTREATED", sex: "B", rr: 2.0, provisional: true, citationIds: "CAN-10" },
  { cancerCode: "STOMACH", factorCode: "HPYLORI_TREATED", sex: "B", rr: 0.9, provisional: true, citationIds: "CAN-10", note: "제균 시 HR 0.45 (미치료 대비)" },
  { cancerCode: "STOMACH", factorCode: "FHX_STOMACH", sex: "B", rr: 1.8, provisional: true, citationIds: "CAN-3,CAN-10" },
  { cancerCode: "STOMACH", factorCode: "ATROPHIC", sex: "B", rr: 2.0, provisional: true, citationIds: "CAN-3" },
  { cancerCode: "STOMACH", factorCode: "SMOKING_CURRENT", sex: "B", rr: 1.5, provisional: true, citationIds: "CAN-3,CAN-13" },
  { cancerCode: "STOMACH", factorCode: "ALCOHOL_HEAVY", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-3" },
  { cancerCode: "STOMACH", factorCode: "GGT_HIGH", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-8" },
  { cancerCode: "STOMACH", factorCode: "LOW_HB", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-3" },
  { cancerCode: "STOMACH", factorCode: "SALTY", sex: "B", rr: 1.3, provisional: true, citationIds: "CAN-16" },
  { cancerCode: "STOMACH", factorCode: "CHARRED", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-16" },
  // 대장암
  { cancerCode: "COLORECTAL", factorCode: "FHX_COLORECTAL", sex: "B", rr: 2.0, provisional: true, citationIds: "CAN-2" },
  { cancerCode: "COLORECTAL", factorCode: "POLYP", sex: "B", rr: 2.0, provisional: true, citationIds: "CAN-2" },
  { cancerCode: "COLORECTAL", factorCode: "OBESITY_BMI25", sex: "B", rr: 1.3, provisional: true, citationIds: "CAN-2,CAN-12" },
  { cancerCode: "COLORECTAL", factorCode: "ABD_OBESITY", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-2" },
  { cancerCode: "COLORECTAL", factorCode: "FBG_126", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-2,CAN-7" },
  { cancerCode: "COLORECTAL", factorCode: "ALCOHOL_HEAVY", sex: "B", rr: 1.4, provisional: true, citationIds: "CAN-2" },
  { cancerCode: "COLORECTAL", factorCode: "SMOKING_CURRENT", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-2,CAN-13" },
  { cancerCode: "COLORECTAL", factorCode: "INACTIVE", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-2" },
  { cancerCode: "COLORECTAL", factorCode: "PROCESSED_MEAT", sex: "B", rr: 1.2, provisional: true, citationIds: "CAN-16" },
  // 식도암 (남)
  { cancerCode: "ESOPHAGUS", factorCode: "FLUSHING_DRINKER", sex: "M", rr: 3.0, provisional: true, citationIds: "CAN-11" },
  { cancerCode: "ESOPHAGUS", factorCode: "ALCOHOL_HEAVY", sex: "M", rr: 2.5, provisional: true, citationIds: "CAN-11" },
  { cancerCode: "ESOPHAGUS", factorCode: "SMOKING_CURRENT", sex: "M", rr: 2.0, provisional: true, citationIds: "CAN-13" },
  { cancerCode: "ESOPHAGUS", factorCode: "GGT_HIGH", sex: "M", rr: 1.5, provisional: true, citationIds: "CAN-9" },
  // 췌장암
  { cancerCode: "PANCREAS", factorCode: "FBG_140", sex: "M", rr: 1.91, citationIds: "CAN-7", note: "공복혈당 140 이상 남성 HR 1.91" },
  { cancerCode: "PANCREAS", factorCode: "FBG_126", sex: "B", rr: 1.4, provisional: true, citationIds: "CAN-7" },
  { cancerCode: "PANCREAS", factorCode: "SMOKING_CURRENT", sex: "B", rr: 1.7, provisional: true, citationIds: "CAN-4,CAN-13" },
  { cancerCode: "PANCREAS", factorCode: "OBESITY_BMI30", sex: "F", rr: 1.8, citationIds: "CAN-15", note: "BMI 30 이상 여성 HR 1.80" },
  { cancerCode: "PANCREAS", factorCode: "OBESITY_BMI25", sex: "M", rr: 1.2, provisional: true, citationIds: "CAN-4" },
  { cancerCode: "PANCREAS", factorCode: "ALCOHOL_HEAVY", sex: "F", rr: 1.2, provisional: true, citationIds: "CAN-4" },
  // 유방암 (여)
  { cancerCode: "BREAST", factorCode: "POSTMENO_OBESITY", sex: "F", rr: 1.38, citationIds: "CAN-15", note: "50세 이상 BMI 30 이상 HR 1.38" },
  { cancerCode: "BREAST", factorCode: "FHX_BREAST", sex: "F", rr: 2.0, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "ALCOHOL_ANY", sex: "F", rr: 1.2, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "INACTIVE", sex: "F", rr: 1.1, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "MENARCHE_EARLY", sex: "F", rr: 1.2, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "MENOPAUSE_LATE", sex: "F", rr: 1.3, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "NULLIPAROUS_LATE", sex: "F", rr: 1.3, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "NO_BREASTFEED", sex: "F", rr: 1.1, provisional: true, citationIds: "CAN-14" },
  { cancerCode: "BREAST", factorCode: "HRT_5Y", sex: "F", rr: 1.3, provisional: true, citationIds: "CAN-14" },
  // B 등급: 위험도 대신 생활습관 안내만 (rr 은 영향 요인 표시용)
  { cancerCode: "KIDNEY_BLADDER", factorCode: "SMOKING_CURRENT", sex: "M", rr: 1.5, provisional: true, citationIds: "CAN-13" },
  { cancerCode: "KIDNEY_BLADDER", factorCode: "OBESITY_BMI25", sex: "M", rr: 1.3, provisional: true, citationIds: "CAN-12" },
  { cancerCode: "KIDNEY_BLADDER", factorCode: "HTN_140", sex: "M", rr: 1.2, provisional: true, citationIds: "CAN-12" },
  { cancerCode: "ENDOMETRIUM", factorCode: "OBESITY_BMI25", sex: "F", rr: 1.5, provisional: true, citationIds: "CAN-12" },
  { cancerCode: "ENDOMETRIUM", factorCode: "FBG_126", sex: "F", rr: 1.3, provisional: true, citationIds: "CAN-12" },
];

// ───────────────────────── 1쪽: 오늘부터 바꿀 습관 (논문 기반 룰) ─────────────────────────

export const habits = [
  { id: "H-QUIT", title: "담배 끊기", subtitle: "모든 암·혈관 위험을 함께 낮춤", icon: "smoke", triggers: "SMOKING_CURRENT,SMOKING_HEAVY", priority: 1, citationIds: "CAN-13,BIO-7" },
  { id: "H-ALC", title: "술은 주 1회 이하", subtitle: "간 수치·위·대장 부담", icon: "glass", triggers: "ALCOHOL_HEAVY,ALCOHOL_GT168,GGT_HIGH", priority: 2, citationIds: "CAN-5,CAN-8,BIO-7" },
  { id: "H-SBP", title: "혈압 140/90 미만 관리", subtitle: "치매·뇌혈관·심혈관 공통 원인", icon: "heart", triggers: "HTN_140", priority: 3, citationIds: "BIO-10,BIO-7" },
  { id: "H-SALT", title: "국물 남기기", subtitle: "혈압·위암 위험 요인", icon: "bowl", triggers: "SALTY,HTN_140", priority: 4, citationIds: "DIET-HTN,CAN-16" },
  { id: "H-WALK", title: "하루 30분 빠르게 걷기", subtitle: "혈당·혈압·체중 동시 개선", icon: "walk", triggers: "INACTIVE,OBESITY_BMI25,ABD_OBESITY,FBG_126", priority: 5, citationIds: "BIO-7,CAN-2" },
  { id: "H-WAIST", title: "허리둘레 2cm 줄이기", subtitle: "대사증후군·대장암 위험 감소", icon: "scale", triggers: "ABD_OBESITY,OBESITY_BMI25", priority: 6, citationIds: "DIET-KSSO,CAN-12" },
  { id: "H-CHAR", title: "탄 음식 피하기", subtitle: "위암 위험 요인", icon: "fire", triggers: "CHARRED", priority: 7, citationIds: "CAN-16" },
  { id: "H-MEAT", title: "햄·소시지 줄이기", subtitle: "대장암의 확실한 위험요인", icon: "meat", triggers: "PROCESSED_MEAT", priority: 8, citationIds: "CAN-16" },
  { id: "H-SUGAR", title: "단 음료 끊기", subtitle: "공복혈당·중성지방을 함께 낮춤", icon: "drop", triggers: "FBG_126,DIABETES,TG_HIGH", priority: 9, citationIds: "DIET-KDA,DIET-LIPID" },
  { id: "H-HP", title: "헬리코박터 검사·제균", subtitle: "가족력이 있으면 위암 위험 절반 이하", icon: "stomach", triggers: "HPYLORI_UNTREATED,FHX_STOMACH", priority: 10, citationIds: "CAN-10" },
  { id: "H-HBV", title: "B형·C형간염 검사", subtitle: "간암의 가장 강한 예측인자", icon: "liver", triggers: "HEPATITIS_UNKNOWN", priority: 11, citationIds: "CAN-5" },
  { id: "H-LDL", title: "LDL 116 이하로", subtitle: "치매·관상동맥 위험 감소", icon: "drop", triggers: "LDL_GT116", priority: 12, citationIds: "BIO-7,DIET-LIPID" },
  { id: "H-NUTRI", title: "복용약 영양 상담", subtitle: "부족해지기 쉬운 영양소 확인", icon: "pill", triggers: "DRUG_DEPLETION", priority: 13, citationIds: "" },
  { id: "H-ENDO", title: "위·대장 내시경 정기 검사", subtitle: "조기 발견이 가장 확실한 예방", icon: "scope", triggers: "CANCER_GI_HIGH", priority: 14, citationIds: "CAN-17" },
];

// 모든 지표가 건강할 때 '중요한 순위'로 보여줄 3가지
export const importanceItems = [
  { id: "I-BP", rank: 1, title: "혈압 유지", detail: "혈압은 치매·뇌혈관·심혈관 위험에 모두 연결된 수치입니다", action: "→ 1년에 한 번 이상 혈압 확인" },
  { id: "I-GLU", rank: 2, title: "혈당 유지", detail: "공복혈당 100 미만을 유지하면 당뇨·대사증후군을 예방합니다", action: "→ 단 음료 대신 물" },
  { id: "I-WAIST", rank: 3, title: "허리둘레 유지", detail: "허리둘레는 대사증후군의 첫 신호입니다", action: "→ 주 150분 운동 유지" },
  { id: "I-SCREEN", rank: 4, title: "국가 암검진", detail: "증상이 없어도 위·대장 검진은 정해진 주기에 받으세요", action: "→ 검진 일정 확인" },
];

// ───────────────────────── 6쪽: 영양소 설명 ─────────────────────────

export const nutrientInfo: Record<string, { role: string; symptom: string }> = {
  VIT_B12: { role: "신경·적혈구 생성", symptom: "피로 · 손발 저림 · 빈혈" },
  MG: { role: "근육·신경 안정", symptom: "근육 경련 · 피로" },
  K: { role: "혈압·근육 기능", symptom: "근력 저하 · 부정맥" },
  NA: { role: "체액 균형", symptom: "두통 · 어지러움 · 혼동" },
  CA: { role: "뼈 건강", symptom: "뼈 약화" },
  VIT_D: { role: "뼈·면역", symptom: "뼈 약화 · 근력 저하" },
  COQ10: { role: "세포 에너지·근육 기능", symptom: "근육통 · 피로감" },
  VIT_B1: { role: "에너지 대사·신경", symptom: "피로 · 부종 · 신경 증상" },
  FOLATE: { role: "세포 생성·혈관 건강", symptom: "피로 · 빈혈 · 혈관 건강 저하" },
  VIT_B6: { role: "신경·단백질 대사", symptom: "손발 저림 · 입술 갈라짐" },
  CARNITINE: { role: "지방 에너지 대사", symptom: "근력 저하 · 피로" },
  IRON: { role: "산소 운반", symptom: "빈혈 · 숨참 · 피로" },
  VIT_A: { role: "시력·피부", symptom: "야맹증 · 피부 건조" },
  VIT_E: { role: "항산화", symptom: "신경 증상" },
  VIT_K: { role: "혈액 응고·뼈", symptom: "멍 · 출혈 경향" },
  BETACAROTENE: { role: "항산화·비타민A 원료", symptom: "피부 건조" },
  ZINC: { role: "면역·상처 회복", symptom: "면역 저하 · 미각 변화" },
  BIOTIN: { role: "피부·모발", symptom: "탈모 · 피부염" },
  PROBIOTICS: { role: "장 건강", symptom: "설사 (항생제 연관)" },
  OMEGA3: { role: "중성지방 관리", symptom: "" },
};

// 검사 수치 기반 영양 성분 (약물 소모와 별개, 결과지 '검사 수치' 줄)
export const labNutrientRules = [
  { id: "LAB-OMEGA3", nutrientCode: "OMEGA3", nutrientName: "오메가3", rule: "tg>=150", text: "중성지방 관리", citationIds: "DIET-LIPID" },
];

// 6쪽 '함께 먹을 때 주의하세요' · 식단 문서 '약물과 식단 주의 연동'
export const interactionRules = [
  { id: "X-K-SALT", classIds: "ACEI,ARB,K_SPARING", title: "혈압약 + 칼륨 저염소금", detail: "칼륨이 올라갈 수 있어 칼륨 보충제·저염소금은 의사와 상의 후 사용하세요", dietAction: "NO_K_SALT", citationIds: "DRUG-R26" },
  { id: "X-WARFARIN", classIds: "WARFARIN", title: "와파린 + 녹색채소·녹즙", detail: "채소는 매일 비슷한 양으로, 비타민 K 보충제·녹즙은 피하세요", dietAction: "STEADY_VEG", citationIds: "DRUG-R26" },
  { id: "X-STATIN-RYR", classIds: "STATIN", title: "홍국(모나콜린K) + 스타틴", detail: "같은 작용이라 함께 먹으면 중복됩니다", citationIds: "DRUG-R26" },
  { id: "X-STATIN-GF", classIds: "STATIN", title: "일부 스타틴 + 자몽주스", detail: "자몽주스를 많이 마시면 약 농도가 오를 수 있어요. 약사에게 확인하세요", dietAction: "NO_GRAPEFRUIT", citationIds: "DRUG-R26" },
  { id: "X-CCB-GF", classIds: "CCB", title: "칼슘채널차단제 + 자몽(주스)", detail: "함께 먹으면 약효가 강해질 수 있어요 (제품별 허가사항 확인)", dietAction: "NO_GRAPEFRUIT", citationIds: "DRUG-R26" },
  { id: "X-OMEGA3-ANTICOAG", classIds: "WARFARIN,DOAC,ANTIPLATELET,ASPIRIN", title: "오메가3 + 항응고·항혈소판제", detail: "혈액을 묽게 하는 약을 드시면 오메가3 시작 전 꼭 알려 주세요", citationIds: "DRUG-R26" },
  { id: "X-ABX-DAIRY", classIds: "TETRACYCLINE,QUINOLONE", title: "항생제 + 우유·칼슘", detail: "항생제와 우유·칼슘·철분은 2시간 띄워 드세요", dietAction: "SPACE_DAIRY", citationIds: "DRUG-R26" },
  { id: "X-THYROID", classIds: "THYROID", title: "갑상선약 + 칼슘·철분", detail: "갑상선약은 빈속에, 칼슘·철분과는 4시간 띄워요", citationIds: "DRUG-R26" },
  { id: "X-ORLISTAT", classIds: "ORLISTAT", title: "오르리스타트 + 종합비타민", detail: "기름진 식사는 줄이고 비타민은 자기 전에 드세요", citationIds: "DRUG-R21" },
  { id: "X-HYPO", classIds: "INSULIN,SU", title: "혈당약 + 끼니 거르기", detail: "혈당약을 드시면 끼니를 거르지 마세요", dietAction: "NO_SKIP_MEAL", citationIds: "DIET-KDA" },
  { id: "X-PPI-CA", classIds: "PPI,H2RA,PCAB", title: "위산억제제 복용 중 칼슘 고르기", detail: "구연산칼슘 형태가 흡수에 유리합니다", citationIds: "DRUG-R02" },
  { id: "X-LIVER-SUPP", labRule: "ggt>63|alt>40", title: "고용량 녹차추출물·비타민A", detail: "간 수치가 높아 간에 부담이 될 수 있어요", citationIds: "" },
];

// ───────────────────────── 7쪽: 체형 (BMI 4단계 × 허리 2단계) ─────────────────────────

export const bodyTypes = [
  { code: "T1", name: "저체중형", bmiClass: "UNDER", waistClass: "NORMAL", direction: "증량·단백질 보강", kcalFactor: 35, weightGoal: "표준체중 방향으로 증량",
    plate: { veg: "⅓", protein: "⅓", grain: "⅓", snack: "간식" }, description: "체중이 표준보다 적은 체형",
    diseases: [{ name: "근감소·골다공증", why: "근육과 뼈를 만들 재료가 부족" }, { name: "빈혈·면역 저하", why: "열량·단백질 부족" }] },
  { code: "T2", name: "균형형", bmiClass: "NORMAL", waistClass: "NORMAL", direction: "유지", kcalFactor: 30, weightGoal: "현 체중 유지",
    plate: { veg: "½", protein: "¼", grain: "¼" }, description: "체중과 허리둘레가 모두 정상인 체형",
    diseases: [{ name: "현재 체형 관련 위험 낮음", why: "지금 습관을 유지하세요" }] },
  { code: "T3", name: "과체중형", bmiClass: "OVER", waistClass: "NORMAL", direction: "가벼운 감량", kcalFactor: 27.5, weightGoal: "6개월 3~5% 감량",
    plate: { veg: "½", protein: "¼", grain: "¼" }, description: "체중이 조금 많지만 복부비만은 없는 체형",
    diseases: [{ name: "고혈압·이상지질혈증", why: "체중이 늘면 혈압·지질이 함께 오름" }] },
  { code: "T4", name: "전신비만형", bmiClass: "OBESE", waistClass: "NORMAL", direction: "감량", kcalFactor: 25, weightGoal: "6개월 5~10% 감량",
    plate: { veg: "½", protein: "¼", grain: "¼" }, description: "전신 체지방이 많은 체형",
    diseases: [{ name: "고혈압·당뇨", why: "체지방 증가 → 인슐린 저항성" }, { name: "관절 질환", why: "체중 부하" }, { name: "대장암 위험", why: "비만은 IARC 판정 대장암 위험인자" }] },
  { code: "T5", name: "저체중 복부비만형", bmiClass: "UNDER", waistClass: "HIGH", direction: "근육·단백질 보강, 당류 제한", kcalFactor: 30, weightGoal: "체중 유지, 허리 감소",
    plate: { veg: "⅓", protein: "⅓", grain: "⅓" }, description: "마른 편이지만 배에 지방이 쌓인 체형", messageStyle: "WAIST_FOCUS",
    diseases: [{ name: "인슐린 저항성", why: "내장지방이 혈당 조절을 방해" }, { name: "근감소", why: "근육량 부족" }] },
  { code: "T6", name: "마른 복부비만형", bmiClass: "NORMAL", waistClass: "HIGH", direction: "당류·정제탄수 제한, 단백질 보강", kcalFactor: 30, weightGoal: "허리 기준 미만",
    plate: { veg: "½", protein: "¼", grain: "¼" }, description: "체중은 정상이지만 내장지방이 많은 체형", messageStyle: "WAIST_FOCUS",
    diseases: [{ name: "대사증후군", why: "내장지방 → 혈압·혈당·중성지방 상승" }, { name: "지방간", why: "내장지방이 간에 쌓임" }] },
  { code: "T7", name: "복부비만형", bmiClass: "OVER", waistClass: "HIGH", direction: "감량, 정제탄수 제한", kcalFactor: 25, weightGoal: "6개월 5%, 허리 기준 미만",
    plate: { veg: "½", protein: "¼", grain: "¼" }, description: "과체중에 복부비만이 함께 있는 체형",
    diseases: [{ name: "대사증후군", why: "내장지방 → 인슐린 저항성" }, { name: "고혈압·고지혈증 악화", why: "혈압·중성지방 상승" }, { name: "지방간 위험", why: "간에 지방 축적" }] },
  { code: "T8", name: "복합비만형", bmiClass: "OBESE", waistClass: "HIGH", direction: "감량 우선", kcalFactor: 25, weightGoal: "6개월 5~10%, 허리 기준 미만",
    plate: { veg: "½", protein: "¼", grain: "¼" }, description: "전신 비만 + 복부비만이 함께 있는 체형",
    diseases: [{ name: "대사증후군", why: "전신 지방 + 내장지방 증가 → 인슐린 저항성" }, { name: "고혈압·고지혈증 악화", why: "혈압·중성지방 상승" }, { name: "지방간 위험", why: "간에 지방 축적" }, { name: "대장암 위험", why: "비만은 IARC 판정 대장암 위험인자" }] },
];

// ───────────────────────── 7쪽: 식단 태그·패턴·라이브러리 ─────────────────────────

export const dietPatterns = [
  { code: "RENAL", name: "신장 보호식", line: "짜게 먹지 않고, 단백질은 적당히. 칼륨·인 제한은 의료진과 정해요.", rank: 1, filterTags: "저염,단백질 조절" },
  { code: "DIABETIC", name: "당뇨식", line: "끼니마다 밥양을 일정하게, 채소를 먼저 먹고 단 음료는 끊어요.", rank: 2, filterTags: "당뇨식" },
  { code: "DASH", name: "저염 DASH", line: "국물은 남기고, 채소·과일·저지방 우유를 매일 챙겨요.", rank: 3, filterTags: "저염" },
  { code: "MED", name: "지중해식", line: "고기 대신 생선·두부, 흰쌀 대신 잡곡, 기름은 들기름·견과로 바꿔요.", rank: 4, filterTags: "저포화지방" },
  { code: "LOWSUGAR_MED", name: "저당 지중해식", line: "술·단 음료를 줄이고 생선·두부·잡곡으로 바꿔요.", rank: 4, filterTags: "저당,저포화지방" },
  { code: "LIVER", name: "간 보호 감량식", line: "술과 단 음료를 끊고 체중을 조금씩 줄여요.", rank: 5, filterTags: "저당,저열량" },
  { code: "GAIN", name: "증량식", line: "세 끼에 간식 1~2번, 끼니마다 단백질 반찬을 넣어요.", rank: 6, filterTags: "고단백" },
  { code: "BALANCED", name: "균형 건강식", line: "채소 반, 단백질 ¼, 통곡물 ¼ 접시를 유지해요.", rank: 9, filterTags: "" },
];

export const dietTags = [
  { code: "CKD", name: "신장 기능 저하", rule: "eGFR 60 미만 또는 요단백 양성", pattern: "RENAL", priority: 1, limits: { sodiumMax: 2000, proteinPerKgMax: 0.8 }, citation: "DIET-KDIGO" },
  { code: "DM", name: "당뇨", rule: "당뇨 진단 또는 공복혈당 126 이상", pattern: "DIABETIC", priority: 2, limits: { carbPctMax: 65, sugarMin: true, fiberMin: 25 }, citation: "DIET-KDA" },
  { code: "HTN", name: "고혈압", rule: "고혈압 진단 또는 140/90 이상", pattern: "DASH", priority: 2, limits: { sodiumMax: 2000 }, citation: "DIET-HTN" },
  { code: "BP_WARN", name: "혈압 주의", rule: "130~139/80~89", pattern: "DASH", priority: 4, limits: { sodiumMax: 2000 }, citation: "DIET-HTN" },
  { code: "LDL_HIGH", name: "고LDL 콜레스테롤", rule: "LDL 130 이상 또는 고지혈증 치료 중", pattern: "MED", priority: 3, limits: { fatPctMax: 30, satFatPctMax: 7, fiberMin: 25, sugarPctMax: 20 }, citation: "DIET-LIPID" },
  { code: "TG_HIGH", name: "고중성지방", rule: "중성지방 150 이상", pattern: "LOWSUGAR_MED", priority: 3, limits: { sugarMin: true, alcoholMin: true }, citation: "DIET-LIPID" },
  { code: "HDL_LOW", name: "저HDL", rule: "HDL 남 40·여 50 미만", pattern: "MED", priority: 4, limits: {}, citation: "DIET-LIPID" },
  { code: "LIVER", name: "지방간·간수치", rule: "지방간 진단, ALT 40 초과 또는 γ-GTP 높음", pattern: "LIVER", priority: 3, limits: { sugarMin: true, alcoholMin: true }, citation: "DIET-MASLD" },
  { code: "OBESE", name: "복부비만·비만", rule: "체형 T4·T7·T8", pattern: null, priority: 9, limits: {}, citation: "DIET-KSSO" },
  { code: "IFG", name: "공복혈당장애", rule: "공복혈당 100~125", pattern: "DIABETIC", priority: 4, limits: { sugarMin: true }, citation: "DIET-KDA" },
  { code: "GASTRIC", name: "위암 위험", rule: "암 결과지 위암 선정 또는 짠 음식", pattern: "DASH", priority: 4, limits: { sodiumMax: 2000 }, citation: "CAN-16" },
  { code: "CRC", name: "대장암 위험", rule: "암 결과지 대장암 선정", pattern: null, priority: 4, limits: { fiberMin: 25, noProcessedMeat: true }, citation: "CAN-16" },
  { code: "ANEMIA", name: "빈혈", rule: "혈색소 남 13·여 12 미만", pattern: null, priority: 4, limits: {}, citation: null },
  { code: "BONE", name: "뼈 건강", rule: "폐경 여성, 스테로이드 장기 복용", pattern: null, priority: 4, limits: {}, citation: "DRUG-R10" },
  { code: "UNDER", name: "저체중", rule: "체형 T1·T5", pattern: "GAIN", priority: 9, limits: {}, citation: null },
];

export const dietLibrary = [
  { id: "L01", category: "INCREASE", title: "채소·해조류 한 접시 먼저", detail: "포만감은 높이고 열량은 낮춰요.", tags: "OBESE,GASTRIC,DM", sortOrder: 1 },
  { id: "L02", category: "INCREASE", title: "칼륨 많은 채소·과일", detail: "나트륨 배출을 도와요.", tags: "HTN,BP_WARN", offWhen: "EGFR_LT45,K_RAISING_DRUG", altText: "칼륨 많은 채소·과일은 의료진과 확인 후 드세요.", sortOrder: 2 },
  { id: "L03", category: "INCREASE", title: "등푸른생선 주 2회", detail: "중성지방을 낮추고 좋은 지방을 채워요.", tags: "TG_HIGH,LDL_HIGH,HDL_LOW", offWhen: "GOUT", sortOrder: 3 },
  { id: "L04", category: "INCREASE", title: "통곡물·콩 (섬유질 25 g)", detail: "장 통과 시간을 줄이고 콜레스테롤 흡수를 줄여요.", tags: "CRC,LDL_HIGH,DM", sortOrder: 4 },
  { id: "L05", category: "INCREASE", title: "두부·달걀·생선 단백질", detail: "감량 중에도 근육을 지켜요.", tags: "OBESE,UNDER", offWhen: "CKD", sortOrder: 5 },
  { id: "L06", category: "INCREASE", title: "저지방 우유·두유", detail: "칼슘을 채워요.", tags: "HTN,BONE,CRC", sortOrder: 6 },
  { id: "L07", category: "INCREASE", title: "살코기·조개·시금치 + 비타민 C", detail: "철분 흡수를 도와요.", tags: "ANEMIA", sortOrder: 7 },
  { id: "L08", category: "SWAP", title: "흰쌀 → 잡곡밥 2/3공기", detail: "탄수화물 양과 속도를 함께 줄여요.", tags: "OBESE,DM,IFG", offWhen: "UNDER", sortOrder: 8 },
  { id: "L09", category: "SWAP", title: "채소 → 단백질 → 밥 순서로", detail: "식후 혈당이 천천히 올라요.", tags: "DM,IFG", sortOrder: 9 },
  { id: "L10", category: "SWAP", title: "붉은 고기 → 생선·두부", detail: "포화지방을 줄여요.", tags: "LDL_HIGH,CRC", sortOrder: 10 },
  { id: "L11", category: "SWAP", title: "튀김·볶음 → 찜·구이·데침", detail: "열량과 포화지방을 줄여요.", tags: "OBESE,LDL_HIGH,LIVER", sortOrder: 11 },
  { id: "L12", category: "SWAP", title: "소금 → 식초·레몬·향신채", detail: "간을 연하게 해도 맛을 살려요.", tags: "HTN,GASTRIC,CKD", sortOrder: 12 },
  { id: "L13", category: "REDUCE", title: "국물·젓갈·장아찌", detail: "나트륨의 절반 이상이 국물과 절임에서 와요.", tags: "HTN,GASTRIC,CKD", sortOrder: 13 },
  { id: "L14", category: "REDUCE", title: "술·단순당", detail: "중성지방·간 수치를 직접 올려요.", tags: "TG_HIGH,LIVER,DM", sortOrder: 14 },
  { id: "L15", category: "REDUCE", title: "야식·밤 간식", detail: "복부 지방이 가장 빨리 늘어나는 습관이에요.", tags: "OBESE,WAIST", sortOrder: 15 },
  { id: "L16", category: "REDUCE", title: "단 음료·과일주스", detail: "혈당을 가장 빨리 올려요.", tags: "DM,IFG,TG_HIGH,LIVER", sortOrder: 16 },
  { id: "L17", category: "REDUCE", title: "햄·소시지·베이컨", detail: "대장암의 확실한 위험요인이에요.", tags: "CRC,HTN", sortOrder: 17 },
  { id: "L18", category: "REDUCE", title: "직화·탄 음식", detail: "탄 부분에 발암물질이 생겨요.", tags: "GASTRIC", sortOrder: 18 },
];

// 도시락이 없을 때의 '직접 차리기' 예시 (결과지 v5 예시 식단)
export const diyMeals = [
  { id: "M-B1", slot: "BREAKFAST", pattern: "DASH,MED,LOWSUGAR_MED,DIABETIC,LIVER,BALANCED", menu: "잡곡밥 2/3공기, 두부구이, 시금치나물, 김", kcal: 440, sodium: 480 },
  { id: "M-L1", slot: "LUNCH", pattern: "DASH,MED,LOWSUGAR_MED,DIABETIC,BALANCED", menu: "비빔밥(고추장 절반) + 국물 남기기, 오이무침", kcal: 580, sodium: 900 },
  { id: "M-D1", slot: "DINNER", pattern: "DASH,MED,LOWSUGAR_MED,DIABETIC,LIVER,BALANCED", menu: "고등어구이, 쌈채소, 현미밥 1/2공기, 된장 조금", kcal: 490, sodium: 460 },
  { id: "M-S1", slot: "SNACK", pattern: "DASH,MED,LOWSUGAR_MED,DIABETIC,LIVER,BALANCED", menu: "무가당 요거트 + 견과 한 줌", kcal: 150, sodium: 60 },
  { id: "M-B2", slot: "BREAKFAST", pattern: "RENAL", menu: "흰밥 2/3공기, 달걀찜(소금 적게), 데친 양배추", kcal: 420, sodium: 400 },
  { id: "M-L2", slot: "LUNCH", pattern: "RENAL,LIVER", menu: "닭가슴살 채소볶음, 잡곡밥 2/3공기, 무생채", kcal: 520, sodium: 650 },
  { id: "M-D2", slot: "DINNER", pattern: "RENAL", menu: "흰살생선찜, 애호박나물, 밥 2/3공기", kcal: 480, sodium: 550 },
  { id: "M-B3", slot: "BREAKFAST", pattern: "GAIN", menu: "잡곡밥 1공기, 달걀 2개, 두유 1팩, 바나나", kcal: 650, sodium: 450 },
  { id: "M-L3", slot: "LUNCH", pattern: "GAIN,LIVER", menu: "소고기 채소덮밥, 두부조림, 나물", kcal: 750, sodium: 900 },
  { id: "M-D3", slot: "DINNER", pattern: "GAIN", menu: "연어구이, 잡곡밥 1공기, 시금치무침, 된장국 반 그릇", kcal: 700, sodium: 800 },
  { id: "M-S3", slot: "SNACK", pattern: "GAIN,RENAL", menu: "우유 1컵 + 통밀빵 1쪽", kcal: 250, sodium: 200 },
];

// ───────────────────────── 8쪽: 진료비 ─────────────────────────
// ⚠ 임시값. 국민건강보험공단 「건강보험통계연보」 성·연령별 1인당 진료비로 교체하세요.

const costBase: Record<string, Record<number, number>> = {
  M: { 20: 650000, 25: 700000, 30: 800000, 35: 950000, 40: 1150000, 45: 1400000, 50: 1800000, 55: 2250000, 60: 2800000, 65: 3500000, 70: 4400000, 75: 5300000, 80: 6200000 },
  F: { 20: 900000, 25: 1000000, 30: 1150000, 35: 1250000, 40: 1350000, 45: 1550000, 50: 1950000, 55: 2350000, 60: 2850000, 65: 3500000, 70: 4300000, 75: 5200000, 80: 6100000 },
};
export const costStats = (["M", "F"] as const).flatMap((sex) =>
  Object.entries(costBase[sex]).flatMap(([from, base2024]) =>
    [2023, 2024, 2025, 2026].map((year) => ({
      sex, ageFrom: Number(from), ageTo: Number(from) === 80 ? 120 : Number(from) + 4, year,
      avgCost: Math.round(base2024 * Math.pow(1.05, year - 2024) / 1000) * 1000,
      provisional: true, source: "임시값 — 건강보험통계연보로 교체 필요",
    })),
  ),
);

export const diseaseCosts = [
  // baseInc5y: 40~50대 기준 5년 발생률 근사 (임시값 — 공단 표본코호트 발생률로 교체)
  { code: "HTN", name: "고혈압", annualCost: 450000, baseInc5y: 0.12 },
  { code: "DM", name: "당뇨", annualCost: 950000, baseInc5y: 0.06 },
  { code: "DYSLIPIDEMIA", name: "이상지질혈증", annualCost: 350000, baseInc5y: 0.1 },
  { code: "METS", name: "대사증후군(합병증 관리)", annualCost: 700000, baseInc5y: 0.08 },
  { code: "STROKE", name: "뇌혈관질환", annualCost: 2500000, onsetCost: 9000000, baseInc5y: 0.012 },
  { code: "CHD", name: "허혈성심장질환", annualCost: 1800000, onsetCost: 8000000, baseInc5y: 0.015 },
  { code: "CVD", name: "심혈관질환", annualCost: 1800000, onsetCost: 8000000, baseInc5y: 0.025 },
  { code: "DEMENTIA", name: "치매", annualCost: 3500000, baseInc5y: 0.002 },
  { code: "CANCER", name: "암(평균, 암종 1개당)", annualCost: 4000000, onsetCost: 15000000, baseInc5y: 0.004 },
].map((d) => ({ ...d, provisional: true, source: "임시값 — 공단 질병별 진료비 통계로 교체 필요" }));
