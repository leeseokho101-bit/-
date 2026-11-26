import type { ReportResult } from "@/lib/engine";
import { Cite, Icon, Page } from "./ui";

const NUT_COLORS = ["#e26a5f", "#f0a24b", "#c9a227", "#3aa57a", "#6f8ee8", "#9a6be0", "#4ab0c4", "#c46aa8"];
const trunc = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);

export function Page6Drugs({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const d = r.drugs;
  const meds = d.meds;
  const labs = d.labLinks;
  const nuts = d.nutrients;
  const leftN = meds.length + labs.length;
  const H = Math.max(leftN * 58, nuts.length * 46, 120) + 10;
  const ly = (i: number) => (H / Math.max(leftN, 1)) * (i + 0.5);
  const ny = (j: number) => (H / Math.max(nuts.length, 1)) * (j + 0.5);
  const nutIndex = Object.fromEntries(nuts.map((n, j) => [n.code, j]));

  return (
    <Page r={r} n={6} total={total} icon="pill" title="복용약물 분석 및 영양제 추천"
      lead={<>오래 먹는 약은 특정 영양소를 부족하게 만들 수 있습니다. <b>어떤 약 → 어떤 영양소가 줄고 → 부족하면 어떤 증상</b>이 생기는지 선을 따라 확인하세요. 근거가 확실한 것(근거등급 A·B)만 표시합니다.</>}>
      {meds.length === 0 && labs.length === 0 ? (
        <div className="alert info">입력된 복용약이 없습니다. 복용 중인 약을 입력하면 부족해지기 쉬운 영양소를 찾아 드립니다.</div>
      ) : (
        <div className="box tint" style={{ padding: "12px 12px 8px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "37% 26% 37%", fontSize: 11, color: "var(--muted)", fontWeight: 700, marginBottom: 4 }}><span>복용 중인 약</span><span>부족해지는 영양소</span><span>부족하면 나타나는 증상</span></div>
          <svg viewBox={`0 0 700 ${H}`} width="100%" role="img" aria-label="복용약과 부족해지는 영양소 연결도">
            {d.links.map((l, k) => nutIndex[l.nutrientCode] != null && (
              <path key={k} d={`M250 ${ly(l.medIndex)} C 300 ${ly(l.medIndex)}, 300 ${ny(nutIndex[l.nutrientCode])}, 330 ${ny(nutIndex[l.nutrientCode])}`} stroke={NUT_COLORS[nutIndex[l.nutrientCode] % 8]} strokeWidth="2.2" fill="none" opacity="0.85" />
            ))}
            {labs.map((l, i) => nutIndex[l.nutrientCode] != null && (
              <path key={`lab${i}`} d={`M250 ${ly(meds.length + i)} C 300 ${ly(meds.length + i)}, 300 ${ny(nutIndex[l.nutrientCode])}, 330 ${ny(nutIndex[l.nutrientCode])}`} stroke="#9a6be0" strokeWidth="2" strokeDasharray="5 4" fill="none" />
            ))}
            {meds.map((m, i) => (
              <g key={m.name + i}>
                <rect x="2" y={ly(i) - 24} width="248" height="48" rx="12" fill="#fff" stroke={m.hasDepletion ? "#b9a3e0" : "#ddd8e4"} strokeWidth="1.5" />
                <ellipse cx="30" cy={ly(i)} rx="16" ry="9" fill="#e6e1ee" stroke="#b6aec4" />
                <text x="56" y={ly(i) - 4} fontSize="14" fontWeight="800" fill="#1f1b2e">{trunc(m.ingredient, 12)}</text>
                <text x="56" y={ly(i) + 13} fontSize="10" fill="#5a5468">{trunc(m.classLabel, 22)}</text>
                {!m.hasDepletion && <text x="244" y={ly(i) + 13} fontSize="9" textAnchor="end" fill="#8a8496">근거 확실한 소모 없음</text>}
              </g>
            ))}
            {labs.map((l, i) => (
              <g key={l.label}>
                <rect x="2" y={ly(meds.length + i) - 22} width="248" height="44" rx="12" fill="#fff" stroke="#b9a3e0" strokeDasharray="5 4" />
                <text x="20" y={ly(meds.length + i) - 3} fontSize="13" fontWeight="800" fill="#1f1b2e">검사 수치</text>
                <text x="20" y={ly(meds.length + i) + 13} fontSize="10" fill="#5a5468">{l.label}</text>
              </g>
            ))}
            {nuts.map((n, j) => (
              <g key={n.code}>
                <rect x="330" y={ny(j) - 17} width="120" height="34" rx="17" fill={NUT_COLORS[j % 8]} />
                <circle cx="330" cy={ny(j) - 17} r="9" fill="#fff" stroke={NUT_COLORS[j % 8]} /><text x="330" y={ny(j) - 13.5} fontSize="10" textAnchor="middle" fontWeight="800" fill={NUT_COLORS[j % 8]}>{j + 1}</text>
                <text x="390" y={ny(j) + 4.5} fontSize="12.5" textAnchor="middle" fontWeight="800" fill="#fff">{trunc(n.name, 9)}</text>
                <line x1="450" y1={ny(j)} x2="470" y2={ny(j)} stroke="#c9c2d6" />
                <rect x="470" y={ny(j) - 15} width="228" height="30" rx="8" fill="#fff" stroke="#e4deec" />
                <text x="482" y={ny(j) + 4} fontSize="11" fill="#3a3546">{trunc(n.code === "OMEGA3" ? n.text : n.symptom ?? n.role ?? "", 22)}</text>
                {n.sources.filter((s) => s.kind === "MED").length > 1 && <text x="690" y={ny(j) + 4} fontSize="9.5" textAnchor="end" fill="#b93a0a" fontWeight="800">약 {n.sources.filter((s) => s.kind === "MED").length}개</text>}
              </g>
            ))}
          </svg>
          {d.mechanisms.length > 0 && (
            <div className="r-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(3, d.mechanisms.length)}, minmax(0,1fr))`, gap: 6, marginTop: 6 }}>
              {d.mechanisms.slice(0, 3).map((m) => <div key={m.med} style={{ background: "#fff", borderRadius: 8, padding: "6px 8px", fontSize: 10.5 }}><b style={{ color: "var(--accent-ink)" }}>{m.med}</b> {m.text}</div>)}
            </div>
          )}
        </div>
      )}

      {nuts.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="h2"><Icon name="check" color="var(--accent)" /> 추천 영양 성분 <span className="note">번호 = 추천 순서 (근거 등급 × 관련 장기 나이 가중치)</span></div>
          <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
            {nuts.slice(0, 6).map((n, j) => (
              <div key={n.code} className="box" style={{ display: "flex", gap: 10, padding: "10px 12px" }}>
                <span style={{ width: 24, height: 24, borderRadius: 99, background: NUT_COLORS[j % 8], color: "#fff", fontWeight: 800, fontSize: 12, display: "grid", placeItems: "center", flex: "none" }}>{j + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{n.name}{n.grade && <span className="chip accent" style={{ marginLeft: 4 }}>근거 {n.grade}</span>}<Cite ids={n.citationIds} refIndex={refIndex} /></div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>{n.role}</div>
                  <div style={{ fontSize: 11, color: "var(--warn-bar)", fontWeight: 700 }}>← {n.sources.map((s) => s.label).join(" + ")}</div>
                  {n.monitoring && <div style={{ fontSize: 10.5, color: "var(--ink-2)" }}>확인: {n.monitoring}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.cautions.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="h2"><Icon name="alert" color="var(--warn-bar)" /> 함께 먹을 때 주의하세요</div>
          <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 8 }}>
            {d.cautions.slice(0, 6).map((c) => (
              <div key={c.title} className="box" style={{ background: "#fff8ee", borderColor: "#f5dcb6", padding: "10px 12px", display: "flex", gap: 8 }}>
                <Icon name="pill" color="var(--warn-bar)" />
                <div><b style={{ fontSize: 13 }}>{c.title}</b><Cite ids={c.citationIds} refIndex={refIndex} /><div style={{ fontSize: 11.5, color: "var(--ink-2)" }}>{c.detail}</div></div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{ fontSize: 11, color: "var(--muted)" }}>영양제 시작 전 담당 의사·약사와 상담하세요. 용량은 복용 약과 검사 수치에 따라 달라집니다. 약품 분류: 국내 급여·비급여 품목 28,359개 제품을 WHO ATC 2024 로 분류한 약품 DB.</div>
    </Page>
  );
}
