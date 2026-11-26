"use client";
/**
 * 공단 데이터 수기 입력 (검진 · 문진 · 복용약물 · 진료비)
 * 사진 판독 결과도 이 화면에 채워서 사용자가 확인 후 저장합니다.
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AnalysisInput, QuestionnaireAnswers } from "@/lib/types";

type Med = { name: string; productCode?: string | null; durationMonths?: number | null; candidates?: { code: string; name: string }[] };
export type Prefill = Partial<Pick<AnalysisInput, "checkup" | "answers" | "costs">> & { medications?: Med[]; unreadable?: string[] };

const CHECKUP_FIELDS: [keyof AnalysisInput["checkup"], string, string, number?][] = [
  ["height", "키", "cm"], ["weight", "체중", "kg"], ["waist", "허리둘레", "cm"], ["hip", "엉덩이둘레 (선택)", "cm"],
  ["sbp", "수축기 혈압", "mmHg"], ["dbp", "이완기 혈압", "mmHg"], ["fbg", "공복혈당", "mg/dL"],
  ["totalChol", "총콜레스테롤", "mg/dL"], ["tg", "중성지방", "mg/dL"], ["hdl", "HDL 콜레스테롤", "mg/dL"], ["ldl", "LDL 콜레스테롤", "mg/dL"],
  ["ast", "AST(GOT)", "IU/L"], ["alt", "ALT(GPT)", "IU/L"], ["ggt", "감마GTP", "IU/L"],
  ["creatinine", "혈청 크레아티닌", "mg/dL", 0.01], ["egfr", "신사구체여과율", "mL/min"], ["hemoglobin", "혈색소", "g/dL", 0.1],
];

function Num({ name, label, unit, value, step, onChange }: { name: string; label: string; unit: string; value: unknown; step?: number; onChange: (v: number | null) => void }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label} <span className="muted" style={{ fontWeight: 400 }}>{unit}</span></label>
      <input id={name} inputMode="decimal" type="number" step={step ?? "any"} min={0} value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
    </div>
  );
}

function Seg<T extends string>({ name, label, value, options, onChange }: { name: string; label: string; value: T | undefined; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="field">
      <span className="label" id={`${name}-l`}>{label}</span>
      <div className="seg" role="radiogroup" aria-labelledby={`${name}-l`} style={{ flexWrap: "wrap" }}>
        {options.map(([v, t]) => <label key={v}><input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} /><span>{t}</span></label>)}
      </div>
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked?: boolean; onChange: (v: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

function DrugSearch({ onPick }: { onPick: (m: Med) => void }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<{ code: string; name: string; classLabel: string }[]>([]);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (t.current) clearTimeout(t.current);
    if (q.trim().length < 2) { setItems([]); return; }
    t.current = setTimeout(async () => {
      const r = await fetch(`/api/drugs/search?q=${encodeURIComponent(q)}`);
      if (r.ok) setItems((await r.json()).items);
    }, 250);
  }, [q]);
  return (
    <div className="field" style={{ position: "relative" }}>
      <label htmlFor="drug-q">약 이름으로 찾기</label>
      <input id="drug-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 메트포르민, 리피토, 노바스크" autoComplete="off" />
      <span className="hint">국내 급여·비급여 28,359개 제품에서 찾습니다. 목록에 없으면 입력한 이름 그대로 추가할 수 있어요.</span>
      {q.trim().length >= 2 && (
        <ul role="listbox" aria-label="검색 결과" style={{ listStyle: "none", margin: 0, padding: 4, border: "1px solid var(--line)", borderRadius: 10, maxHeight: 260, overflow: "auto", background: "#fff" }}>
          {items.map((it) => (
            <li key={it.code}><button type="button" className="check" style={{ width: "100%", textAlign: "left", background: "none", border: 0, padding: "8px", borderRadius: 8, cursor: "pointer", display: "block" }}
              onClick={() => { onPick({ name: it.name, productCode: it.code, durationMonths: 12 }); setQ(""); }}>
              <b style={{ fontSize: 14 }}>{it.name}</b><br /><span className="small muted">{it.classLabel || "분류 정보 없음"} · 코드 {it.code}</span>
            </button></li>
          ))}
          <li><button type="button" className="btn ghost" style={{ width: "100%", minHeight: 40 }} onClick={() => { onPick({ name: q.trim(), durationMonths: 12 }); setQ(""); }}>"{q.trim()}" 그대로 추가</button></li>
        </ul>
      )}
    </div>
  );
}

export function InputForm({ initial, source = "MANUAL", sex }: { initial: Prefill; source?: "MANUAL" | "OCR"; sex: "M" | "F" }) {
  const router = useRouter();
  const year = new Date().getFullYear();
  const [c, setC] = useState<AnalysisInput["checkup"]>({ examDate: new Date().toISOString().slice(0, 10), ...initial.checkup });
  const [a, setA] = useState<QuestionnaireAnswers>({ smoking: "NEVER", ...initial.answers });
  const [meds, setMeds] = useState<Med[]>(initial.medications ?? []);
  const [costs, setCosts] = useState<Record<number, string>>(Object.fromEntries((initial.costs ?? []).map((x) => [x.year, String(x.totalCost)])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const setCk = (k: keyof AnalysisInput["checkup"]) => (v: unknown) => setC((p) => ({ ...p, [k]: v }));
  const setAn = <K extends keyof QuestionnaireAnswers>(k: K) => (v: QuestionnaireAnswers[K]) => setA((p) => ({ ...p, [k]: v }));
  const fam = new Set(a.familyCancer ?? []);

  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null);
      const body = {
        source, checkup: c, answers: a,
        medications: meds.map((m) => ({ name: m.name, productCode: m.productCode ?? null, durationMonths: m.durationMonths ?? null })),
        costs: Object.entries(costs).filter(([, v]) => v !== "").map(([y, v]) => ({ year: Number(y), totalCost: Math.round(Number(v)) })),
      };
      const res = await fetch("/api/input", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(j.error ?? "저장에 실패했습니다."); setBusy(false); return; }
      const r = await fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checkupId: j.checkupId }) });
      const rj = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(rj.error ?? "분석에 실패했습니다."); setBusy(false); return; }
      router.push(`/report/${rj.id}`);
    }}>
      {initial.unreadable && initial.unreadable.length > 0 && <div className="alert info">사진에서 읽지 못한 항목: {initial.unreadable.join(", ")} — 직접 입력해 주세요.</div>}

      <fieldset className="stack">
        <legend>1. 건강검진 결과</legend>
        <div className="field" style={{ maxWidth: 220 }}><label htmlFor="examDate">검진일</label><input id="examDate" type="date" required value={c.examDate} onChange={(e) => setCk("examDate")(e.target.value)} /></div>
        <div className="fields">
          {CHECKUP_FIELDS.map(([k, label, unit, step]) => <Num key={k} name={k} label={label} unit={unit} step={step} value={c[k]} onChange={setCk(k)} />)}
        </div>
        <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
          <Seg name="urineProtein" label="요단백" value={c.urineProtein ?? undefined} options={[["NEG", "음성"], ["TRACE", "약양성"], ["POS", "양성"]]} onChange={setCk("urineProtein")} />
          <Seg name="hbsag" label="B형간염 표면항원" value={c.hbsag ?? undefined} options={[["NEG", "음성"], ["POS", "양성"], ["UNKNOWN", "모름"]]} onChange={setCk("hbsag")} />
          <Seg name="hcvAb" label="C형간염 항체" value={c.hcvAb ?? undefined} options={[["NEG", "음성"], ["POS", "양성"], ["UNKNOWN", "모름"]]} onChange={setCk("hcvAb")} />
        </div>
      </fieldset>

      <fieldset className="stack">
        <legend>2. 문진 (생활습관·병력)</legend>
        <Seg name="smoking" label="흡연" value={a.smoking} options={[["NEVER", "피운 적 없음"], ["FORMER", "끊었음"], ["CURRENT", "현재 흡연"]]} onChange={setAn("smoking")} />
        {a.smoking === "CURRENT" && <div className="fields"><Num name="cig" label="하루 흡연량" unit="개비" value={a.cigarettesPerDay} onChange={(v) => setAn("cigarettesPerDay")(v ?? undefined)} /><Num name="smy" label="흡연 기간" unit="년" value={a.smokingYears} onChange={(v) => setAn("smokingYears")(v ?? undefined)} /><Num name="sma" label="흡연 시작 나이" unit="세" value={a.smokingStartAge} onChange={(v) => setAn("smokingStartAge")(v ?? undefined)} /></div>}
        <div className="fields">
          <Num name="dpw" label="음주 횟수" unit="주당" value={a.drinksPerWeek} onChange={(v) => setAn("drinksPerWeek")(v ?? undefined)} />
          <Num name="dpo" label="1회 음주량" unit="소주 잔" value={a.drinksPerOccasion} onChange={(v) => setAn("drinksPerOccasion")(v ?? undefined)} />
          <Num name="act" label="중강도 이상 운동" unit="분/주" value={a.activityMinutesPerWeek} onChange={(v) => setAn("activityMinutesPerWeek")(v ?? undefined)} />
        </div>
        <div className="row">
          <Check label="고혈압 진단" checked={a.dxHypertension} onChange={setAn("dxHypertension")} />
          <Check label="당뇨 진단" checked={a.dxDiabetes} onChange={setAn("dxDiabetes")} />
          <Check label="이상지질혈증 진단" checked={a.dxDyslipidemia} onChange={setAn("dxDyslipidemia")} />
          <Check label="C형간염 병력" checked={a.dxHepatitisC} onChange={setAn("dxHepatitisC")} />
        </div>
        <Seg name="hbv" label="B형간염 보유" value={a.hbvCarrier} options={[["NO", "아니오"], ["YES", "예"], ["UNKNOWN", "모름"]]} onChange={setAn("hbvCarrier")} />
      </fieldset>

      <fieldset className="stack">
        <legend>3. 추가 문진 (암 위험)</legend>
        <div className="field"><span className="label">부모·형제·자녀 중 암 진단자 (해당 암 모두)</span>
          <div className="row">{([["STOMACH", "위"], ["COLORECTAL", "대장"], ["LIVER", "간"], ["LUNG", "폐"], ["BREAST", "유방"], ["OTHER", "기타"]] as const).map(([k, t]) => (
            <Check key={k} label={t} checked={fam.has(k)} onChange={(v) => { const s = new Set(fam); if (v) s.add(k); else s.delete(k); setAn("familyCancer")([...s]); }} />
          ))}</div>
        </div>
        <div className="row">
          <Check label="간경변·지방간 진단" checked={a.liverDisease} onChange={setAn("liverDisease")} />
          <Check label="위축성위염·장상피화생 진단" checked={a.atrophicGastritis} onChange={setAn("atrophicGastritis")} />
          <Check label="대장 용종 진단·제거" checked={a.colonPolyp} onChange={setAn("colonPolyp")} />
        </div>
        <Seg name="hp" label="헬리코박터 감염" value={a.hpylori} options={[["NONE", "없음"], ["TREATED", "있음·제균 완료"], ["UNTREATED", "있음·미치료"], ["UNKNOWN", "모름"]]} onChange={setAn("hpylori")} />
        <Seg name="flush" label="술 한두 잔에 얼굴이 빨개짐" value={a.alcoholFlush} options={[["ALWAYS", "항상"], ["SOMETIMES", "가끔"], ["NO", "아니오"]]} onChange={setAn("alcoholFlush")} />
        {sex === "F" && (
          <div className="stack" style={{ gap: 10 }}>
            <div className="fields">
              <Num name="men" label="초경 나이" unit="세" value={a.menarcheAge} onChange={(v) => setAn("menarcheAge")(v ?? undefined)} />
              <Num name="fb" label="첫 출산 나이 (없으면 비움)" unit="세" value={a.firstBirthAge} onChange={(v) => setAn("firstBirthAge")(v)} />
              {a.menopause && <Num name="mpa" label="폐경 나이" unit="세" value={a.menopauseAge} onChange={(v) => setAn("menopauseAge")(v ?? undefined)} />}
            </div>
            <div className="row"><Check label="폐경" checked={a.menopause} onChange={setAn("menopause")} /><Check label="모유수유 경험" checked={a.breastfed} onChange={setAn("breastfed")} /></div>
            <Seg name="hrt" label="갱년기 여성호르몬제 복용" value={a.hrt} options={[["NONE", "없음"], ["LT5", "5년 미만"], ["GE5", "5년 이상"]]} onChange={setAn("hrt")} />
          </div>
        )}
      </fieldset>

      <fieldset className="stack">
        <legend>4. 식습관</legend>
        <div className="row">
          <Check label="짠 음식·국물 자주" checked={a.saltyFood} onChange={setAn("saltyFood")} />
          <Check label="탄 음식·직화구이 자주" checked={a.charredFood} onChange={setAn("charredFood")} />
          <Check label="햄·소시지 등 가공육 자주" checked={a.processedMeat} onChange={setAn("processedMeat")} />
          <Check label="붉은 고기 주 3회 이상" checked={a.redMeat} onChange={setAn("redMeat")} />
          <Check label="채소·통곡물 적게" checked={a.lowFiber} onChange={setAn("lowFiber")} />
          <Check label="통풍 진단" checked={a.gout} onChange={setAn("gout")} />
        </div>
      </fieldset>

      <fieldset className="stack">
        <legend>5. 복용 중인 약</legend>
        <DrugSearch onPick={(m) => setMeds((p) => [...p, m])} />
        {meds.length > 0 && (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {meds.map((m, i) => (
              <li key={i} className="card" style={{ padding: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 240px" }}>
                  <b>{m.name}</b>{m.productCode ? <span className="small muted"> · {m.productCode}</span> : <span className="chip warn" style={{ marginLeft: 6 }}>약품 DB 미연결</span>}
                  {!m.productCode && m.candidates && m.candidates.length > 0 && (
                    <div className="field" style={{ marginTop: 6 }}>
                      <label htmlFor={`cand-${i}`} className="small">약품 DB에서 고르기</label>
                      <select id={`cand-${i}`} defaultValue="" onChange={(e) => { const c = m.candidates!.find((x) => x.code === e.target.value); if (c) setMeds((p) => p.map((x, j) => j === i ? { ...x, name: c.name, productCode: c.code } : x)); }}>
                        <option value="">선택…</option>{m.candidates.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                <div className="field" style={{ width: 130 }}><label htmlFor={`dur-${i}`} className="small">복용 기간(개월)</label><input id={`dur-${i}`} type="number" min={0} value={m.durationMonths ?? ""} onChange={(e) => setMeds((p) => p.map((x, j) => j === i ? { ...x, durationMonths: e.target.value === "" ? null : Number(e.target.value) } : x))} /></div>
                <button type="button" className="btn ghost" onClick={() => setMeds((p) => p.filter((_, j) => j !== i))} aria-label={`${m.name} 삭제`}>삭제</button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <fieldset className="stack">
        <legend>6. 연간 진료비 (공단 진료내역의 총진료비)</legend>
        <div className="fields">
          {[year - 2, year - 1, year].map((y) => <Num key={y} name={`cost-${y}`} label={`${y}년`} unit="원" value={costs[y] ?? ""} onChange={(v) => setCosts((p) => ({ ...p, [y]: v == null ? "" : String(v) }))} />)}
        </div>
      </fieldset>

      {err && <div className="alert err" role="alert">{err}</div>}
      <button className="btn block" type="submit" disabled={busy}>{busy ? "저장하고 분석하는 중…" : "저장하고 분석하기"}</button>
    </form>
  );
}
