// 결과지 v5 시안의 예시 인물(홍길동)을 데모 사용자로 넣습니다.
import type { PrismaClient } from "@prisma/client";
import type { QuestionnaireAnswers } from "../../src/lib/types";

export const DEMO_EMAIL = "demo@alphaage.local";

export const demoCheckup = {
  examDate: new Date("2026-11-10"), source: "MANUAL",
  height: 172, weight: 77.2, waist: 92, hip: 98, sbp: 148, dbp: 92, fbg: 118, totalChol: 205, tg: 230, hdl: 37, ldl: 128,
  ast: 32, alt: 41, ggt: 72, creatinine: 1.0, egfr: 88, hemoglobin: 14.6, urineProtein: "NEG", hbsag: "NEG", hcvAb: "UNKNOWN",
};

export const demoAnswers: QuestionnaireAnswers = {
  smoking: "CURRENT", cigarettesPerDay: 15, smokingYears: 25, smokingStartAge: 21,
  drinksPerWeek: 3, drinksPerOccasion: 7, activityMinutesPerWeek: 40,
  dxHypertension: true, dxDiabetes: true, dxDyslipidemia: true, hbvCarrier: "NO",
  familyCancer: [], liverDisease: false, hpylori: "UNKNOWN", atrophicGastritis: false, colonPolyp: false, alcoholFlush: "NO",
  saltyFood: true, charredFood: true, processedMeat: true, redMeat: true, lowFiber: true,
};

const demoMeds = ["암로디핀", "메트포르민", "아토르바스타틴", "판토프라졸"];

export async function seedDemoUser(prisma: PrismaClient) {
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL, emailVerified: new Date(), name: "홍길동", gender: "M", phone: "010-0000-0000",
      birthDate: new Date("1980-03-14"), onboardedAt: new Date(),
    },
  });
  await prisma.checkup.create({ data: { ...demoCheckup, userId: user.id } });
  await prisma.questionnaire.create({ data: { userId: user.id, source: "MANUAL", answers: JSON.stringify(demoAnswers) } });
  for (const name of demoMeds) {
    // 성분명이 포함된 경구 제품 하나를 대표로 연결
    const p = await prisma.drugProduct.findFirst({ where: { name: { contains: name }, route: "경구", ingredientCount: 1 }, orderBy: { code: "asc" } });
    await prisma.medication.create({ data: { userId: user.id, source: "MANUAL", name: p?.name ?? name, productCode: p?.code, durationMonths: 36 } });
  }
  for (const [year, totalCost] of [[2024, 1980000], [2025, 2450000], [2026, 2210000]] as const) {
    await prisma.medicalCost.create({ data: { userId: user.id, year, totalCost, selfPay: Math.round(totalCost * 0.3), source: "MANUAL" } });
  }
  return user.id;
}
