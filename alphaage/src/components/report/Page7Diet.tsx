import type { ReportResult } from "@/lib/engine";
import { Cite, Icon, Page } from "./ui";

const BMI_COLS = [["UNDER", "저체중", "<18.5"], ["NORMAL", "정상", "18.5~22.9"], ["OVER", "과체중", "23~24.9"], ["OBESE", "비만", "≥25"]] as const;
const SLOT = { BREAKFAST: "아침", LUNCH: "점심", DINNER: "저녁", SNACK: "간식" } as Record<string, string>;
const CAT = { INCREASE: ["늘리기", "var(--ok)", "var(--ok-bg)"], SWAP: ["바꾸기", "var(--accent-ink)", "var(--accent-bg)"], REDUCE: ["줄이기", "var(--risk)", "var(--risk-bg)"] } as const;

function Plate({ plate }: { plate: Record<string, string> }) {
  const frac = (s: string) => (s === "½" ? 0.5 : s === "¼" ? 0.25 : s === "⅓" ? 1 / 3 : 0);
  const parts = [["채소", plate.veg, "#7cc38a"], ["단백질", plate.protein, "#f0a24b"], ["통곡물", plate.grain, "#c9a46a"]] as const;
  let acc = 0;
  const R = 34, C = 2 * Math.PI * R;
  return (
    <svg viewBox="0 0 120 84" width="120" height="84" role="img" aria-label={`한 끼 접시: 채소 ${plate.veg}, 단백질 ${plate.protein}, 통곡물 ${plate.grain}`}>
      <g transform="translate(42 42) rotate(-90)">
        {parts.map(([n, v, c]) => { const f = frac(v); const el = <circle key={n} r={R} fill="none" stroke={c} strokeWidth="16" strokeDasharray={`${f * C} ${C}`} strokeDashoffset={-acc * C} />; acc += f; return el; })}
      </g>
      {parts.map(([n, v, c], i) => <text key={n} x="84" y={22 + i * 18} fontSize="9.5" fill="#3a3546"><tspan fill={c} fontWeight="800">■</tspan> {n} {v}</text>)}
    </svg>
  );
}

export function Page7Diet({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const d = r.diet;
  const m = d.metrics;
  const male = r.person.sex === "M";
  return (
    <Page r={r} n={7} total={total} icon="body" title="체형 및 식단 분석" lead={<><b>체형 → 질환 → 식단</b> 순서로 읽으세요. BMI·허리 기준 체형, 질환·암 위험도를 함께 반영한 식사 처방입니다.<Cite ids={d.citationIds} refIndex={refIndex} /></>}>
      <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr", gap: 10 }}>
        <div className="box tint" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="h2"><span className="chip accent">STEP 1</span> 나의 체형</div>
          <div style={{ fontSize: 11, color: "var(--muted)" }}>{d.basis}</div>
          <div style={{ display: "grid", gridTemplateColumns: "54px repeat(4, 1fr)", gap: 3, fontSize: 10.5 }}>
            <span />
            {BMI_COLS.map(([, n, rg]) => <span key={n} style={{ textAlign: "center", color: "var(--muted)" }}><b style={{ color: "var(--ink-2)" }}>{n}</b><br />{rg}</span>)}
            {(["NORMAL", "HIGH"] as const).map((w) => (
              <div key={w} style={{ display: "contents" }}>
                <span style={{ alignSelf: "center", color: "var(--muted)" }}><b style={{ color: "var(--ink-2)" }}>허리 {w === "HIGH" ? "굵음" : "정상"}</b><br />{w === "HIGH" ? `${male ? 90 : 85}↑` : `${male ? 90 : 85} 미만`}</span>
                {BMI_COLS.map(([b]) => {
                  const t = d.grid.find((g) => g.bmiClass === b && g.waistClass === w)!;
                  return <div key={b} style={{ textAlign: "center", borderRadius: 8, padding: "8px 2px", background: t.active ? "var(--accent)" : "#fff", color: t.active ? "#fff" : "var(--ink-2)", fontWeight: t.active ? 800 : 500, border: t.active ? "none" : "1px solid var(--line)" }}>{t.name}</div>;
                })}
              </div>
            ))}
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>체형 유형 ({male ? "남성" : "여성"} 기준)</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent)" }}>{d.bodyType.name}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>{d.bodyType.description}</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4, textAlign: "center", background: "#fff", borderRadius: 10, padding: "6px 4px" }}>
            {[["BMI", m.bmi ?? "-", d.bodyType.bmiClass === "OBESE" || d.bodyType.bmiClass === "OVER"], ["허리", m.waist != null ? `${m.waist}cm` : "-", d.bodyType.waistClass === "HIGH"], ["허리/엉덩이", m.whr ?? "-", (m.whr ?? 0) >= (male ? 0.92 : 0.85)], ["키", m.height != null ? `${m.height}cm` : "-", false], ["체중", m.weight != null ? `${m.weight}kg` : "-", false]].map(([k, v, hot]) => (
              <div key={String(k)}><div style={{ fontSize: 9.5, color: "var(--muted)" }}>{k}</div><b style={{ fontSize: 14, color: hot ? "var(--risk)" : "var(--ink)" }}>{v}</b></div>
            ))}
          </div>
          {d.bodyType.messageStyle === "WAIST_FOCUS" && <div className="small" style={{ color: "var(--accent-ink)" }}>체중보다 <b>배 둘레 줄이기</b>와 근력운동·단백질이 중요합니다.</div>}
        </div>
        <div className="box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="h2"><span className="chip accent">STEP 2</span> 이 체형이 부르는 질환</div>
          {d.chain.map((c, i) => (
            <div key={c.title} style={{ textAlign: "center" }}>
              {i > 0 && <div style={{ color: "var(--risk-bar)", lineHeight: 1, fontSize: 11 }}>↓</div>}
              <div style={{ border: `1px solid ${c.tone === "risk" ? "var(--risk-bar)" : "var(--risk-line)"}`, background: c.tone === "risk" ? "var(--risk-bg)" : "#fffaf7", borderRadius: 10, padding: "3px 8px", lineHeight: 1.35 }}>
                <b style={{ fontSize: 12.5 }}>{c.title}</b> <span className="fg-risk" style={{ fontSize: 10.5 }}>· {c.evidence}</span>
              </div>
            </div>
          ))}
          {d.diseases.slice(0, 4).map((x) => (
            <div key={x.name} style={{ display: "flex", gap: 8, alignItems: "center", border: "1px solid var(--line)", borderRadius: 10, padding: "3px 10px" }}>
              <Icon name={x.icon} color="var(--risk)" size={18} />
              <div><b style={{ fontSize: 12.5 }}>{x.name}</b><div style={{ fontSize: 10.5, color: "var(--muted)" }}>{x.evidence}</div></div>
            </div>
          ))}
        </div>
      </div>

      <div className="box" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="h2"><span className="chip accent">STEP 3</span> 이렇게 드세요 <span className="note">체형·질환·암 위험을 함께 반영한 식단 처방</span></div>
        <div style={{ fontSize: 13 }}>{r.person.name}님 맞춤 식단 = <b style={{ color: "var(--accent)", fontSize: 15 }}>{d.dietName}</b></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}><span className="small muted" style={{ fontSize: 11 }}>이 식단의 근거</span>{d.tags.map((t) => <span key={t.code} className="chip line">{t.name}</span>)}</div>
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${d.prescriptions.length}, minmax(0,1fr))`, gap: 8 }}>
          {d.prescriptions.map((p, i) => (
            <div key={p.code} style={{ border: `1.5px solid ${["#e8a49b", "#f0c27f", "#b9a3e0"][i]}`, borderRadius: 12, padding: "8px 10px", background: ["#fffaf8", "#fffcf5", "#fbf8ff"][i] }}>
              <div style={{ fontSize: 10.5, color: "var(--muted)" }}>처방 {i + 1}{i === 0 ? " · 주 패턴" : ""}</div>
              <b style={{ fontSize: 15 }}>{p.name}</b>
              <div style={{ fontSize: 10.5, color: "var(--ink-2)", lineHeight: 1.4 }}>{p.headline}</div>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--risk)", marginTop: 2 }}>{p.rule}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3, margin: "3px 0" }}>{p.chips.slice(0, 4).map((c) => <span key={c} className="chip dim">{c}</span>)}</div>
            </div>
          ))}
        </div>
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
          {(Object.keys(CAT) as (keyof typeof CAT)[]).map((k) => (
            <div key={k} style={{ background: CAT[k][2], borderRadius: 10, padding: "6px 10px" }}>
              <b style={{ color: CAT[k][1], fontSize: 12.5 }}>{CAT[k][0]}</b>
              <ul style={{ margin: "2px 0 0", paddingLeft: 14, fontSize: 10.5, lineHeight: 1.4 }}>{d.library[k].slice(0, 3).map((x) => <li key={x.id}><b>{x.title}</b>{x.detail && <span className="muted"> — {x.detail}</span>}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "130px repeat(4, minmax(0,1fr))", gap: 8, alignItems: "stretch" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><Plate plate={d.plate} /></div>
          {[["하루 열량", `${d.targets.kcal.toLocaleString()} kcal`, `표준체중 ${d.targets.stdWeight}kg 기준`], ["체중 목표 (6개월)", d.targets.weightGoal != null ? `${d.targets.weightGoal} kg` : "-", d.targets.weightGoalText], ["허리 목표", d.targets.waistGoal, m.waist != null ? `현재 ${m.waist}cm` : ""], ["나트륨 · 섬유질", `${d.targets.sodiumMax.toLocaleString()}mg ↓`, `섬유질 ${d.targets.fiberMin}g 이상${d.targets.proteinPerKgMax ? ` · 단백질 ${d.targets.proteinPerKgMax}g/kg 이하` : ""}`]].map(([k, v, s]) => (
            <div key={k} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 10px" }}>
              <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{k}</div><b style={{ fontSize: 17, color: "var(--accent)" }}>{v}</b><div style={{ fontSize: 10, color: "var(--muted)" }}>{s}</div>
            </div>
          ))}
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}><Icon name="calendar" size={14} /> 하루 식단 예시 ({d.targets.kcal.toLocaleString()}kcal 기준 · {d.mealSource === "PRODUCT" ? "추천 도시락 포함" : "직접 차리기"})</div>
          <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6 }}>
            {d.meals.map((x) => (
              <div key={x.slot} style={{ background: "var(--accent-bg)", borderRadius: 10, padding: "6px 8px", fontSize: 11 }}>
                <b style={{ color: "var(--accent-ink)" }}>{SLOT[x.slot]}</b>
                <div>{x.menu}</div>
                <div style={{ color: "var(--muted)", fontSize: 10 }}>{x.kcal}kcal · 나트륨 {x.sodium}mg</div>
                {x.reasons.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>{x.reasons.map((t) => <span key={t} className="chip ok">{t}</span>)}</div>}
              </div>
            ))}
          </div>
        </div>
        {d.notices.length > 0 && <div style={{ fontSize: 10.5, color: "var(--warn)" }}>{d.notices.join(" ")}</div>}
      </div>
    </Page>
  );
}
