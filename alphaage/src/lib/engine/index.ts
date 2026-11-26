/** 분석 엔진 진입점: 입력 + 설정표 → 결과지 8쪽 데이터 */
import type { AnalysisInput } from "../types";
import type { Knowledge } from "./knowledge";
import { buildFacts, type ResolvedMedication } from "./facts";
import { computeBioAge, type BioAgeResult } from "./bioAge";
import { computeDiseases, type DiseaseResult } from "./disease";
import { computeCancer, type CancerResult } from "./cancer";
import { computeDrugs, type DrugResult } from "./drugs";
import { computeDiet, type DietResult } from "./diet";
import { computeCost, type CostResult } from "./cost";
import { computePriorities, type HabitItem, type PriorityItem } from "./priorities";

export interface ReportResult {
  version: 1;
  generatedAt: string;
  person: { name: string; sex: "M" | "F"; age: number; birthDate: string; examDate: string };
  summary: string;
  bio: BioAgeResult;
  priorities: { top: PriorityItem[]; allHealthy: boolean; habits: HabitItem[] };
  disease: DiseaseResult;
  cancer: CancerResult;
  drugs: DrugResult;
  diet: DietResult;
  cost: CostResult;
  citations: { id: string; text: string; url: string | null; checked: boolean }[];
  provisionalNotes: string[];
}

function summarize(bio: BioAgeResult): string {
  const d = bio.delta;
  const head = d > 0 ? `몸 나이는 ${bio.bioAge}세로 실제보다 ${d}살 많습니다.` : d < 0 ? `몸 나이는 ${bio.bioAge}세로 실제보다 ${Math.abs(d)}살 적습니다.` : `몸 나이는 ${bio.bioAge}세로 실제 나이와 같습니다.`;
  const up = bio.domains.filter((x) => x.delta > 0).sort((a, b) => b.delta - a.delta);
  const down = bio.domains.filter((x) => x.delta < 0);
  const parts: string[] = [];
  const upText = up.map((x) => `${x.name}(+${x.delta}세)`).join(" · ");
  if (up.length && down.length) parts.push(`${upText}이 나이를 올리고 ${down.map((x) => x.name).join("·")}은 나이보다 젊습니다.`);
  else if (up.length) parts.push(`${upText}이 나이를 올립니다.`);
  else if (down.length) parts.push(`${down.map((x) => x.name).join("·")}은 나이보다 젊습니다.`);
  return [head, parts.join(" ")].filter(Boolean).join(" ");
}

export function analyze(input: AnalysisInput & { meds: ResolvedMedication[] }, k: Knowledge): ReportResult {
  const f = buildFacts(input, k);
  const bio = computeBioAge(f, k);
  const disease = computeDiseases(f, k);
  const cancer = computeCancer(f, k);
  const domainDelta = Object.fromEntries(bio.domains.map((d) => [d.domain, d.delta]));
  const drugs = computeDrugs(f, k, domainDelta);
  const diet = computeDiet(f, k, cancer, disease);
  const cost = computeCost(f, k, input.costs, disease, cancer);
  const priorities = computePriorities(f, k, disease, cancer, drugs);

  const citeIds = new Set<string>([
    "BIO-1", "BIO-2", "BIO-3",
    ...disease.list.flatMap((d) => [...d.citationIds, ...d.factors.flatMap((x) => x.citationIds)]),
    ...cancer.citationIds, ...drugs.citationIds, ...diet.citationIds, ...priorities.habits.flatMap((h) => h.citationIds),
  ]);
  const citations = [...citeIds].map((id) => k.citations[id]).filter(Boolean).map((c) => ({ id: c.id, text: c.text, url: c.url, checked: c.checked }));

  const provisionalNotes: string[] = [];
  const provInd = bio.indicators.filter((i) => i.provisional).map((i) => i.name);
  if (provInd.length) provisionalNotes.push(`생체나이 기준값 중 ${provInd.join("·")}은(는) 공단 원자료가 없어 초안값을 쓰며 교체 예정입니다. 나머지 지표는 국민건강보험공단 한국인 참조표준 곡선을 씁니다.`);
  if (disease.list.some((d) => d.provisional)) provisionalNotes.push("뇌혈관·관상동맥 위험비 일부와 대사증후군 가중치는 원문 논문 표의 값으로 교체 예정인 임시값입니다.");
  if (cancer.list.some((c) => c.provisional)) provisionalNotes.push("일부 암 위험요인의 상대위험은 근거 논문의 방향을 따른 임시 점수이며 공단 표본코호트로 재보정 예정입니다.");
  if (cost.provisional) provisionalNotes.push("동일 연령대 진료비와 질환별 진료비는 임시값이며 건강보험통계연보 값으로 교체 예정입니다.");

  return {
    version: 1, generatedAt: new Date().toISOString(),
    person: { name: f.name, sex: f.sex, age: f.age, birthDate: f.birthDate, examDate: f.examDate },
    summary: summarize(bio), bio, priorities, disease, cancer, drugs, diet, cost, citations, provisionalNotes,
  };
}

export type { ResolvedMedication };
