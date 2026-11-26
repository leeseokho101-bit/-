/**
 * 국민건강보험공단 데이터 연동 (검진 · 문진 · 투약(복용약물) · 진료비)
 *
 * 공단 데이터는 본인 간편인증(카카오·네이버·PASS 등) 2단계로 받아옵니다.
 *   1) startAuth   : 이름·생년월일·휴대폰으로 인증 요청 → 사용자의 앱으로 인증 알림
 *   2) complete    : 사용자가 앱에서 인증을 마치면 데이터 조회
 *
 * 공급자:
 *   - MOCK  : 연동 전 개발·시연용. 예시 데이터를 돌려줍니다.
 *   - CODEF : 데이터 중계 사업자 API 어댑터. 계약 후 받은 상품 경로를 환경변수로 넣으면 동작합니다.
 * 어느 공급자든 결과는 NhisBundle 하나로 모이고 ingest.ts 가 DB 에 저장합니다.
 * 외부 시스템이 직접 넣을 수 있도록 POST /api/nhis/import 도 같은 형식을 받습니다.
 */
import type { CheckupInput, CostInput, MedicationInput, QuestionnaireAnswers } from "../types";

export interface NhisAuthRequest {
  name: string;
  birthDate: string; // YYYY-MM-DD
  phone: string;
  authMethod: "KAKAO" | "NAVER" | "PASS" | "TOSS";
}
export interface NhisBundle {
  checkups: CheckupInput[];
  questionnaire?: Partial<QuestionnaireAnswers>;
  medications: MedicationInput[];
  costs: CostInput[];
}
export interface NhisProvider {
  name: "MOCK" | "CODEF";
  startAuth(req: NhisAuthRequest): Promise<{ jobRef: string; message: string }>;
  complete(jobRef: string): Promise<NhisBundle>;
}

// ───────────────── MOCK ─────────────────

const mockJobs = new Map<string, NhisAuthRequest>();

export const mockProvider: NhisProvider = {
  name: "MOCK",
  async startAuth(req) {
    const jobRef = `mock-${Date.now().toString(36)}`;
    mockJobs.set(jobRef, req);
    return { jobRef, message: "(시연) 인증 요청을 보냈다고 가정합니다. '인증 완료'를 누르세요." };
  },
  async complete() {
    const year = new Date().getFullYear();
    return {
      checkups: [{
        examDate: `${year}-11-10`, height: 172, weight: 77.2, waist: 92, sbp: 148, dbp: 92, fbg: 118, totalChol: 205, tg: 230, hdl: 37, ldl: 128,
        ast: 32, alt: 41, ggt: 72, creatinine: 1.0, egfr: 88, hemoglobin: 14.6, urineProtein: "NEG", hbsag: "NEG", hcvAb: null,
      }],
      questionnaire: { smoking: "CURRENT", cigarettesPerDay: 15, drinksPerWeek: 3, drinksPerOccasion: 7, activityMinutesPerWeek: 40, dxHypertension: true, dxDiabetes: true, dxDyslipidemia: true },
      medications: [
        { name: "암로디핀", durationMonths: 36 }, { name: "메트포르민", durationMonths: 36 },
        { name: "아토르바스타틴", durationMonths: 24 }, { name: "판토프라졸", durationMonths: 24 },
      ],
      costs: [{ year: year - 2, totalCost: 1980000 }, { year: year - 1, totalCost: 2450000 }, { year, totalCost: 2210000 }],
    };
  },
};

// ───────────────── CODEF 어댑터 ─────────────────
// 계약 후 CODEF 에서 안내받은 상품 경로를 넣으세요 (예: CODEF_PATH_CHECKUP=/v1/kr/public/pp/...).
// 응답 필드명은 상품 문서에 맞춰 mapCodef* 함수에서 연결합니다.

const env = (k: string) => process.env[k] ?? "";

async function codefToken(): Promise<string> {
  const id = env("CODEF_CLIENT_ID"), secret = env("CODEF_CLIENT_SECRET");
  const res = await fetch(env("CODEF_OAUTH_URL") || "https://oauth.codef.io/oauth/token", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials&scope=read",
  });
  if (!res.ok) throw new Error(`CODEF 토큰 발급 실패 (${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function codefCall(pathKey: string, body: Record<string, unknown>) {
  const path = env(pathKey);
  if (!path) throw new Error(`${pathKey} 가 설정되지 않았습니다. CODEF 상품 경로를 환경변수에 넣어 주세요.`);
  const res = await fetch(`${env("CODEF_API_BASE") || "https://development.codef.io"}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await codefToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // CODEF 응답은 URL 인코딩된 JSON 문자열
  const text = decodeURIComponent((await res.text()).replace(/\+/g, " "));
  const json = JSON.parse(text) as { result: { code: string; message: string }; data: unknown };
  if (!json.result?.code?.startsWith("CF-00000") && json.result?.code !== "CF-03002") throw new Error(`공단 조회 실패: ${json.result?.message ?? res.status}`);
  return json;
}

const codefJobs = new Map<string, { req: NhisAuthRequest; twoWay?: unknown }>();
const loginType: Record<NhisAuthRequest["authMethod"], string> = { KAKAO: "1", PASS: "3", NAVER: "6", TOSS: "8" };

/** 상품 응답 → 공통 형식. 실제 필드명은 상품 문서를 보고 채우세요. */
function mapCodefCheckups(data: unknown): CheckupInput[] {
  const rows = (Array.isArray(data) ? data : (data as { resPreviewList?: unknown[] })?.resPreviewList ?? []) as Record<string, string>[];
  const num = (v?: string) => (v ? Number(String(v).replace(/[^\d.]/g, "")) || null : null);
  return rows.map((r) => {
    const [sbp, dbp] = String(r.resBloodPressure ?? "").split("/").map((x) => num(x));
    return {
      examDate: String(r.resCheckupDate ?? "").replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3"),
      height: num(r.resHeight), weight: num(r.resWeight), waist: num(r.resWaist), sbp, dbp,
      fbg: num(r.resFastingBloodSuger ?? r.resFastingBloodSugar), totalChol: num(r.resTotalCholesterol), tg: num(r.resTriglyceride),
      hdl: num(r.resHDLCholesterol), ldl: num(r.resLDLCholesterol), ast: num(r.resAST), alt: num(r.resALT), ggt: num(r.resyGPT),
      creatinine: num(r.resSerumCreatinine), egfr: num(r.resGFR), hemoglobin: num(r.resHemoglobin),
      urineProtein: /양성/.test(r.resUrinaryProtein ?? "") ? "POS" : /약양성|\±/.test(r.resUrinaryProtein ?? "") ? "TRACE" : r.resUrinaryProtein ? "NEG" : null,
    };
  });
}
function mapCodefMeds(data: unknown): MedicationInput[] {
  const rows = (Array.isArray(data) ? data : []) as Record<string, unknown>[];
  return rows.flatMap((r) => ((r.resDrugList as Record<string, string>[]) ?? []).map((d) => ({ name: d.resDrugName ?? d.resProductName, productCode: d.resDrugCode ?? null, durationMonths: null })))
    .filter((m) => m.name);
}
function mapCodefCosts(data: unknown): CostInput[] {
  const rows = (Array.isArray(data) ? data : []) as Record<string, string>[];
  const byYear = new Map<number, number>();
  for (const r of rows) {
    const y = Number(String(r.resTreatStartDate ?? r.resDate ?? "").slice(0, 4));
    const amt = Number(String(r.resTotalAmount ?? r.resPaymentAmt ?? "0").replace(/\D/g, ""));
    if (y) byYear.set(y, (byYear.get(y) ?? 0) + amt);
  }
  return [...byYear.entries()].map(([year, totalCost]) => ({ year, totalCost }));
}

export const codefProvider: NhisProvider = {
  name: "CODEF",
  async startAuth(req) {
    const birth = req.birthDate.replace(/-/g, "");
    const first = await codefCall("CODEF_PATH_CHECKUP", {
      organization: "0002", loginType: "5", loginTypeLevel: loginType[req.authMethod], userName: req.name,
      identity: birth, phoneNo: req.phone.replace(/\D/g, ""), id: `alphaage-${Date.now()}`,
    });
    const jobRef = `codef-${Date.now().toString(36)}`;
    codefJobs.set(jobRef, { req, twoWay: first.data });
    return { jobRef, message: "휴대폰 인증 앱에서 인증을 완료한 뒤 '인증 완료'를 눌러 주세요." };
  },
  async complete(jobRef) {
    const job = codefJobs.get(jobRef);
    if (!job) throw new Error("인증 요청이 만료되었습니다. 다시 시도해 주세요.");
    const twoWay = { is2Way: true, twoWayInfo: job.twoWay, simpleAuth: "1" };
    const checkup = await codefCall("CODEF_PATH_CHECKUP", twoWay);
    const meds = env("CODEF_PATH_MEDICATION") ? await codefCall("CODEF_PATH_MEDICATION", twoWay) : { data: [] };
    const costs = env("CODEF_PATH_TREATMENT") ? await codefCall("CODEF_PATH_TREATMENT", twoWay) : { data: [] };
    codefJobs.delete(jobRef);
    return { checkups: mapCodefCheckups(checkup.data), medications: mapCodefMeds(meds.data), costs: mapCodefCosts(costs.data) };
  },
};

export function nhisProvider(): NhisProvider {
  return process.env.NHIS_PROVIDER === "CODEF" ? codefProvider : mockProvider;
}
