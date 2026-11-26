/** 사용자의 최신 입력을 모아 분석하고 Report 로 저장 */
import type { PrismaClient } from "@prisma/client";
import { analyze, type ReportResult } from "../engine";
import { getKnowledge } from "../engine/knowledge";
import type { AnalysisInput, CheckupInput, QuestionnaireAnswers } from "../types";
import { resolveMedications } from "./drugs";

export class MissingDataError extends Error {}

const DEFAULT_ANSWERS: QuestionnaireAnswers = { smoking: "NEVER" };

export async function buildInput(prisma: PrismaClient, userId: string, checkupId?: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.gender || !user.birthDate) throw new MissingDataError("회원 정보(성별·생년월일)를 먼저 입력해 주세요.");
  const checkup = checkupId
    ? await prisma.checkup.findFirst({ where: { id: checkupId, userId } })
    : await prisma.checkup.findFirst({ where: { userId }, orderBy: { examDate: "desc" } });
  if (!checkup) throw new MissingDataError("검진 데이터를 먼저 입력해 주세요.");
  const q = await prisma.questionnaire.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  const meds = await prisma.medication.findMany({ where: { userId, active: true }, orderBy: { createdAt: "asc" } });
  const costs = await prisma.medicalCost.findMany({ where: { userId }, orderBy: { year: "asc" } });

  const { id: _i, userId: _u, source: _s, raw: _r, createdAt: _c, examDate, ...vals } = checkup;
  const c: CheckupInput = { examDate: examDate.toISOString().slice(0, 10), ...(vals as Omit<CheckupInput, "examDate">) };
  const input: AnalysisInput = {
    person: { name: user.name ?? "회원", sex: user.gender as "M" | "F", birthDate: user.birthDate.toISOString().slice(0, 10) },
    checkup: c,
    answers: q ? { ...DEFAULT_ANSWERS, ...JSON.parse(q.answers) } : DEFAULT_ANSWERS,
    medications: meds.map((m) => ({ name: m.name, productCode: m.productCode, durationMonths: m.durationMonths })),
    costs: costs.map((x) => ({ year: x.year, totalCost: x.totalCost, selfPay: x.selfPay })),
  };
  return { input, checkupId: checkup.id };
}

export async function runAnalysis(prisma: PrismaClient, input: AnalysisInput): Promise<ReportResult> {
  const k = await getKnowledge(prisma);
  const meds = await resolveMedications(prisma, input.medications);
  return analyze({ ...input, meds }, k);
}

export async function createReport(prisma: PrismaClient, userId: string, checkupId?: string) {
  const { input, checkupId: cid } = await buildInput(prisma, userId, checkupId);
  const result = await runAnalysis(prisma, input);
  return prisma.report.create({ data: { userId, checkupId: cid, result: JSON.stringify(result) } });
}

export async function getReport(prisma: PrismaClient, reportId: string, userId?: string) {
  const r = await prisma.report.findFirst({ where: { id: reportId, ...(userId ? { userId } : {}) } });
  return r ? { ...r, data: JSON.parse(r.result) as ReportResult } : null;
}
