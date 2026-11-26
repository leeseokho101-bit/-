/**
 * 1쪽 — 가장 먼저 챙길 3가지 · 오늘부터 바꿀 습관
 *  - 위험한 순위: 암(ln RR), 질환 위험나이(+세), 약을 먹는데 조절이 안 되는 질환 을 같은 점수 척도로 환산해 정렬
 *  - 위험 항목이 없으면(모두 건강) 중요 순위표(ImportanceItem)로 3개를 채움
 *  - 습관: 논문 근거가 붙은 콘텐츠 DB(HabitContent)를 위험요인 트리거로 룰 매칭
 */
import { setting, type Knowledge, type Level } from "./knowledge";
import { MED_GROUPS, type Facts } from "./facts";
import type { DiseaseResult } from "./disease";
import type { CancerResult } from "./cancer";
import type { DrugResult } from "./drugs";

export interface PriorityItem {
  kind: "CANCER" | "DISEASE" | "CONTROL" | "IMPORTANCE";
  code: string; title: string; subtitle: string; level: Level; score: number;
  // 종류별 시각화 데이터
  cancer?: { rr: number; factors: string[] };
  mets?: { criteria: { name: string; value: string; hit: boolean }[]; count: number };
  disease?: { delta: number; causes: string[] };
  control?: { metric: string; value: number; target: number; unit: string; min: number; max: number; med: string; gap: number };
  related: string | null; detail: string; action: string;
}
export interface HabitItem { id: string; title: string; subtitle: string; icon: string | null; citationIds: string[]; because: string[] }

const ids = (s: string | null) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);

export function computePriorities(f: Facts, k: Knowledge, disease: DiseaseResult, cancer: CancerResult, drugs: DrugResult) {
  const w = setting<Record<string, number>>(k, "priority.weights", { diseaseYears: 0.5, cancerLnRR: 2, indicatorYears: 0.35, uncontrolled: 2.2 });
  const threshold = setting<number>(k, "priority.riskThreshold", 1);
  const items: PriorityItem[] = [];

  for (const c of cancer.list.filter((c) => (c.rr ?? 0) >= 2)) {
    const rule = k.cancers.find((x) => x.code === c.code)?.screeningRule;
    items.push({
      kind: "CANCER", code: c.code, title: c.name, subtitle: `평균의 ${c.rr}배`, level: c.level, score: Math.log(c.rr!) * w.cancerLnRR,
      cancer: { rr: c.rr!, factors: c.present.map((p) => p.label) },
      related: null, detail: `${c.present.slice(0, 4).map((p) => p.label).join("·")}이(가) 겹쳐 있습니다.`,
      action: `→ ${c.screening ?? "정기 검진"} ${rule?.high?.label?.includes("매년") ? "매년 받기" : "상담"}`,
    });
  }
  for (const d of disease.list.filter((d) => d.code !== "CVD" && d.delta >= 2)) {
    const shared = disease.list.filter((o) => o.code !== d.code && o.code !== "CVD" && o.delta > 0 && o.causes.some((c) => d.causes.some((dc) => dc.code === c.code)));
    items.push({
      kind: "DISEASE", code: d.code, title: d.name, subtitle: `위험 나이 +${d.delta}세`, level: d.level, score: d.delta * w.diseaseYears,
      mets: d.metsCriteria ? { criteria: d.metsCriteria, count: d.metsCount ?? 0 } : undefined,
      disease: { delta: d.delta, causes: d.causes.slice(0, 3).map((c) => c.display) },
      related: shared.length ? `함께 오르는 위험: ${shared.slice(0, 2).map((o) => `${o.name} +${o.delta}세`).join(" · ")}` : null,
      detail: d.metsCriteria
        ? `${d.metsCount}개 기준 해당 — ${d.metsCriteria.filter((x) => x.hit).map((x) => x.name).slice(0, 3).join("·")}을(를) 한꺼번에 관리`
        : `${d.causes.slice(0, 3).map((c) => c.label).join("·")}이(가) 위험을 올립니다.`,
      action: `→ ${d.causes.find((c) => c.reduction)?.advice ?? d.causes[0]?.advice ?? "생활습관 관리"}`,
    });
  }
  // 약을 먹는데 목표에 못 미치는 경우
  const medName = (groupIds: string[]) => f.meds.find((m) => m.classIds.some((i) => groupIds.includes(i)))?.ingredient ?? "";
  const on = (g: string[]) => g.some((i) => f.medClassIds.has(i));
  if (on(MED_GROUPS.ANTIHTN) && ((f.c.sbp ?? 0) >= 140 || (f.c.dbp ?? 0) >= 90)) {
    items.push({
      kind: "CONTROL", code: "HTN_CONTROL", title: "고혈압 조절", subtitle: `${f.c.sbp}/${f.c.dbp} · 조절 미흡`, level: "risk", score: w.uncontrolled,
      control: { metric: "수축기 혈압", value: f.c.sbp!, target: 140, unit: "mmHg", min: 110, max: 170, med: medName(MED_GROUPS.ANTIHTN), gap: f.c.sbp! - 139 },
      related: "혈압은 치매·뇌혈관·대사증후군 모두에 연결된 수치", detail: "약을 먹고 있지만 목표(140/90 미만)에 못 미칩니다", action: "→ 담당 의사와 목표 재확인",
    });
  }
  if (on(MED_GROUPS.ANTIDM) && (f.c.fbg ?? 0) >= 130) {
    items.push({
      kind: "CONTROL", code: "DM_CONTROL", title: "혈당 조절", subtitle: `공복혈당 ${f.c.fbg} · 조절 미흡`, level: "risk", score: w.uncontrolled * 0.95,
      control: { metric: "공복혈당", value: f.c.fbg!, target: 130, unit: "mg/dL", min: 80, max: 200, med: medName(MED_GROUPS.ANTIDM), gap: f.c.fbg! - 129 },
      related: null, detail: "약을 먹고 있지만 목표(130 미만)에 못 미칩니다", action: "→ 담당 의사와 목표 재확인",
    });
  }
  const ldlTarget = f.flags.has("DIABETES") ? 100 : 130;
  if (on(MED_GROUPS.LIPID) && (f.c.ldl ?? 0) >= ldlTarget) {
    items.push({
      kind: "CONTROL", code: "LDL_CONTROL", title: "LDL 조절", subtitle: `LDL ${f.c.ldl} · 조절 미흡`, level: "warn", score: w.uncontrolled * 0.8,
      control: { metric: "LDL 콜레스테롤", value: f.c.ldl!, target: ldlTarget, unit: "mg/dL", min: 60, max: 190, med: medName(MED_GROUPS.LIPID), gap: f.c.ldl! - ldlTarget + 1 },
      related: null, detail: `약을 먹고 있지만 목표(${ldlTarget} 미만${f.flags.has("DIABETES") ? ", 당뇨 동반" : ""})에 못 미칩니다`, action: "→ 담당 의사와 목표 재확인",
    });
  }

  // 위험한 순서로 3개 — 같은 종류(암/질환/조절)는 최대 2개까지만 넣어 한쪽으로 몰리지 않게 함
  const top: PriorityItem[] = [];
  const perKind: Record<string, number> = {};
  for (const it of items.filter((i) => i.score >= threshold).sort((a, b) => b.score - a.score)) {
    if (top.length >= 3) break;
    if ((perKind[it.kind] ?? 0) >= 2) continue;
    perKind[it.kind] = (perKind[it.kind] ?? 0) + 1;
    top.push(it);
  }
  const allHealthy = top.length === 0;
  for (const imp of k.importance) {
    if (top.length >= 3) break;
    top.push({ kind: "IMPORTANCE", code: imp.id, title: imp.title, subtitle: "중요 관리 항목", level: "ok", score: 0, related: null, detail: imp.detail, action: imp.action });
  }

  // 습관 룰 매칭
  const triggers = new Set(f.flags);
  if (drugs.nutrients.length) triggers.add("DRUG_DEPLETION");
  if (cancer.focus.some((c) => c.code === "STOMACH" || c.code === "COLORECTAL")) triggers.add("CANCER_GI_HIGH");
  const habits: HabitItem[] = k.habits
    .map((h) => ({ h, hits: h.triggers.split(",").map((s) => s.trim()).filter((t) => triggers.has(t)) }))
    .filter((x) => x.hits.length)
    .slice(0, 6)
    .map(({ h, hits }) => ({
      id: h.id, title: h.title, icon: h.icon, citationIds: ids(h.citationIds), because: hits.map((t) => f.flagDetail[t] ?? t),
      subtitle: h.id === "H-NUTRI" && drugs.nutrients.length ? `${drugs.nutrients.slice(0, 2).map((n) => n.name).join(", ")} 보충 검토` : h.subtitle,
    }));

  return { top, allHealthy, habits };
}
