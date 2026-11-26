// 입력 데이터 형식 — 공단 API / 수기 입력 / 사진 판독 모두 이 형식으로 모입니다.

export type Sex = "M" | "F";
export type Tri = "NEG" | "POS" | "UNKNOWN";

export interface CheckupInput {
  examDate: string; // YYYY-MM-DD
  height?: number | null;
  weight?: number | null;
  waist?: number | null;
  hip?: number | null;
  sbp?: number | null;
  dbp?: number | null;
  fbg?: number | null;
  totalChol?: number | null;
  tg?: number | null;
  hdl?: number | null;
  ldl?: number | null;
  ast?: number | null;
  alt?: number | null;
  ggt?: number | null;
  creatinine?: number | null;
  egfr?: number | null;
  hemoglobin?: number | null;
  urineProtein?: "NEG" | "TRACE" | "POS" | null;
  hbsag?: Tri | null;
  hcvAb?: Tri | null;
}

/** 공단 문진 + 추가 문진(암 공통 6·여성 4) + 식습관 */
export interface QuestionnaireAnswers {
  // 공단 문진
  smoking: "NEVER" | "FORMER" | "CURRENT";
  cigarettesPerDay?: number; // 현재 흡연자 하루 개비
  smokingYears?: number;
  smokingStartAge?: number;
  drinksPerWeek?: number; // 주당 음주 횟수
  drinksPerOccasion?: number; // 1회 소주 잔 수
  activityMinutesPerWeek?: number; // 중강도 이상
  dxHypertension?: boolean;
  dxDiabetes?: boolean;
  dxDyslipidemia?: boolean;
  dxHepatitisC?: boolean;
  hbvCarrier?: "YES" | "NO" | "UNKNOWN";
  // 추가 문진 — 공통
  familyCancer?: ("STOMACH" | "COLORECTAL" | "LIVER" | "LUNG" | "BREAST" | "OTHER")[];
  liverDisease?: boolean; // 간경변·지방간 진단
  hpylori?: "NONE" | "TREATED" | "UNTREATED" | "UNKNOWN";
  atrophicGastritis?: boolean;
  colonPolyp?: boolean;
  alcoholFlush?: "ALWAYS" | "SOMETIMES" | "NO";
  // 추가 문진 — 여성
  menarcheAge?: number;
  menopause?: boolean;
  menopauseAge?: number;
  firstBirthAge?: number | null; // null = 출산 경험 없음
  breastfed?: boolean;
  hrt?: "NONE" | "LT5" | "GE5";
  // 식습관 (암·식단)
  saltyFood?: boolean;
  charredFood?: boolean;
  processedMeat?: boolean;
  redMeat?: boolean;
  lowFiber?: boolean;
  gout?: boolean;
  allergies?: string[];
}

export interface MedicationInput {
  name: string;
  productCode?: string | null;
  durationMonths?: number | null;
}

export interface CostInput {
  year: number;
  totalCost: number;
  selfPay?: number | null;
}

export interface Person {
  name: string;
  sex: Sex;
  birthDate: string; // YYYY-MM-DD
}

export interface AnalysisInput {
  person: Person;
  checkup: CheckupInput;
  answers: QuestionnaireAnswers;
  medications: MedicationInput[];
  costs: CostInput[];
}
