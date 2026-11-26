/** 입력(공단 API · 수기 · 사진)을 같은 형식으로 저장 */
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { NhisBundle } from "./nhis";

const num = z.number().finite().nullable().optional();
export const CheckupSchema = z.object({
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  height: num, weight: num, waist: num, hip: num, sbp: num, dbp: num, fbg: num, totalChol: num, tg: num, hdl: num, ldl: num,
  ast: num, alt: num, ggt: num, creatinine: num, egfr: num, hemoglobin: num,
  urineProtein: z.enum(["NEG", "TRACE", "POS"]).nullable().optional(),
  hbsag: z.enum(["NEG", "POS", "UNKNOWN"]).nullable().optional(),
  hcvAb: z.enum(["NEG", "POS", "UNKNOWN"]).nullable().optional(),
});
export const MedicationSchema = z.object({ name: z.string().min(1), productCode: z.string().nullable().optional(), durationMonths: z.number().int().nullable().optional() });
export const CostSchema = z.object({ year: z.number().int().min(2000).max(2100), totalCost: z.number().int().min(0), selfPay: z.number().int().nullable().optional() });
export const BundleSchema = z.object({
  checkups: z.array(CheckupSchema),
  questionnaire: z.record(z.string(), z.unknown()).optional(),
  medications: z.array(MedicationSchema),
  costs: z.array(CostSchema),
});

/** 같은 날짜 검진은 덮어쓰고, 복용약은 이번 입력으로 교체, 진료비는 연도별 upsert */
export async function saveBundle(prisma: PrismaClient, userId: string, bundle: NhisBundle, source: "NHIS_API" | "MANUAL" | "OCR", raw?: unknown) {
  const ids: string[] = [];
  for (const c of bundle.checkups) {
    const examDate = new Date(c.examDate);
    const { examDate: _d, ...vals } = c;
    const exist = await prisma.checkup.findFirst({ where: { userId, examDate } });
    const data = { ...vals, source, raw: raw ? JSON.stringify(raw) : null };
    const row = exist
      ? await prisma.checkup.update({ where: { id: exist.id }, data })
      : await prisma.checkup.create({ data: { ...data, userId, examDate } });
    ids.push(row.id);
  }
  if (bundle.questionnaire && Object.keys(bundle.questionnaire).length) {
    const prev = await prisma.questionnaire.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
    const merged = { ...(prev ? JSON.parse(prev.answers) : {}), ...bundle.questionnaire };
    await prisma.questionnaire.create({ data: { userId, source, answers: JSON.stringify(merged) } });
  }
  if (bundle.medications.length || source === "MANUAL") {
    await prisma.medication.updateMany({ where: { userId, active: true }, data: { active: false } });
    for (const m of bundle.medications) {
      await prisma.medication.create({ data: { userId, source, name: m.name, productCode: m.productCode ?? null, durationMonths: m.durationMonths ?? null } });
    }
  }
  for (const c of bundle.costs) {
    await prisma.medicalCost.upsert({
      where: { userId_year: { userId, year: c.year } },
      update: { totalCost: c.totalCost, selfPay: c.selfPay ?? null, source },
      create: { userId, year: c.year, totalCost: c.totalCost, selfPay: c.selfPay ?? null, source },
    });
  }
  return ids;
}
