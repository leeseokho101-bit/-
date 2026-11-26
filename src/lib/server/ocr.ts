/**
 * 사진 입력: 검진 결과지·약 봉투·처방전 사진에서 수치와 약 이름을 읽습니다 (Claude 비전 + 구조화 출력).
 * 읽은 값은 바로 저장하지 않고 입력 화면에 채워 사용자가 확인한 뒤 저장합니다.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const n = () => z.number().nullable();
export const OcrSchema = z.object({
  documentType: z.enum(["CHECKUP", "MEDICATION", "BOTH", "UNKNOWN"]),
  examDate: z.string().nullable().describe("검진일 YYYY-MM-DD"),
  checkup: z.object({
    height: n().describe("키 cm"), weight: n().describe("체중 kg"), waist: n().describe("허리둘레 cm (인치면 cm 로 환산)"),
    sbp: n().describe("수축기 혈압"), dbp: n().describe("이완기 혈압"), fbg: n().describe("공복혈당 mg/dL"),
    totalChol: n(), tg: n().describe("중성지방"), hdl: n(), ldl: n(),
    ast: n().describe("AST(SGOT)"), alt: n().describe("ALT(SGPT)"), ggt: n().describe("감마지티피"),
    creatinine: n().describe("혈청 크레아티닌 mg/dL"), egfr: n().describe("신사구체여과율"), hemoglobin: n().describe("혈색소 g/dL"),
    urineProtein: z.enum(["NEG", "TRACE", "POS"]).nullable().describe("요단백 음성/약양성/양성"),
    hbsag: z.enum(["NEG", "POS", "UNKNOWN"]).nullable().describe("B형간염 표면항원"),
  }),
  medications: z.array(z.object({
    name: z.string().describe("약 이름(제품명). 성분명이 함께 적혀 있으면 괄호로 포함"),
    durationDays: z.number().nullable().describe("처방 일수"),
  })),
  unreadable: z.array(z.string()).describe("흐리거나 잘려서 읽지 못한 항목 이름"),
});
export type OcrResult = z.infer<typeof OcrSchema>;

const PROMPT = `이 이미지는 한국 국민건강보험공단 일반건강검진 결과지, 약 봉투, 처방전 중 하나 이상입니다.
- 검진 수치는 이미지에 적힌 값만 옮기고, 없거나 읽을 수 없는 항목은 null 로 두세요. 추정하지 마세요.
- 단위가 다르면 지정된 단위로 환산하세요(허리둘레 inch → cm 는 ×2.54, 소수 1자리).
- 혈압이 "148/92" 처럼 적혀 있으면 수축기 148, 이완기 92 입니다.
- 약은 제품명을 그대로 적고, 처방 일수가 보이면 함께 적으세요.
- 흐리거나 잘린 항목은 unreadable 에 항목 이름을 적으세요.`;

export class OcrUnavailableError extends Error {}

const MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export async function readHealthDocument(data: Buffer, mediaType: string): Promise<OcrResult> {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) throw new OcrUnavailableError("사진 판독 API 키(ANTHROPIC_API_KEY)가 설정되지 않았습니다.");
  const client = new Anthropic();
  const b64 = data.toString("base64");
  const source = mediaType === "application/pdf"
    ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } } as const)
    : MEDIA.includes(mediaType as (typeof MEDIA)[number])
      ? ({ type: "image", source: { type: "base64", media_type: mediaType as (typeof MEDIA)[number], data: b64 } } as const)
      : null;
  if (!source) throw new Error("지원하지 않는 파일 형식입니다. (JPG·PNG·WEBP·GIF·PDF)");

  const res = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(OcrSchema) },
    messages: [{ role: "user", content: [source, { type: "text", text: PROMPT }] }],
  });
  if (res.stop_reason === "refusal") throw new Error("이미지를 판독할 수 없습니다.");
  if (!res.parsed_output) throw new Error("판독 결과를 해석하지 못했습니다. 더 선명한 사진으로 다시 시도해 주세요.");
  return res.parsed_output;
}
