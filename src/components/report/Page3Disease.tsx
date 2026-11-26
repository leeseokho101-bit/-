import type { ReportResult } from "@/lib/engine";
import type { DiseaseRisk } from "@/lib/engine/disease";
import { Cite, Icon, Page, signed } from "./ui";

function Body() {
  // 단순화한 인체 실루엣 (위험 부위 위치 표시용)
  return (
    <svg viewBox="0 0 120 260" width="96" height="208" aria-hidden="true">
      <defs><linearGradient id="skin" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f1d9c8" /><stop offset="1" stopColor="#e2bfa8" /></linearGradient></defs>
      <circle cx="60" cy="24" r="18" fill="url(#skin)" />
      <path d="M48 42h24l3 8c10 2 17 7 19 16l7 54c1 6-7 8-9 2l-8-46-2 40 4 58-1 66c0 6-12 6-12 0l-4-62h-2l-4 62c0 6-12 6-12 0l-1-66 4-58-2-40-8 46c-2 6-10 4-9-2l7-54c2-9 9-14 19-16z" fill="url(#skin)" />
      <circle cx="60" cy="20" r="6" fill="#d0342c" opacity="0.85" /><circle cx="60" cy="20" r="11" fill="none" stroke="#d0342c" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="66" cy="70" r="5" fill="#e8730c" opacity="0.9" />
      <circle cx="60" cy="98" r="6" fill="#d0342c" opacity="0.85" />
    </svg>
  );
}

function DiseaseCard({ d }: { d: DiseaseRisk }) {
  const w = (Math.min(10, Math.abs(d.delta)) / 10) * 50;
  return (
    <div className="box" style={{ padding: "7px 10px", borderColor: d.level === "risk" ? "var(--risk-line)" : d.level === "warn" ? "#f5dcb6" : "var(--line)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 20, height: 20, borderRadius: 99, background: d.level === "risk" ? "var(--risk-bar)" : d.level === "warn" ? "var(--warn-bar)" : "var(--ok-bar)", color: "#fff", fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center" }}>{d.rank}</span>
        <b style={{ fontSize: 14 }}>{d.name}</b>
        <span className={`fg-${d.level}`} style={{ marginLeft: "auto", fontSize: 20, fontWeight: 800 }}>{signed(d.delta)}</span>
      </div>
      <div className="track" style={{ marginTop: 5, height: 6 }}>
        <div className="tick" style={{ left: "50%" }} />
        <div className={`fill bar-${d.level === "mid" ? "mid" : d.level}`} style={d.delta >= 0 ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, color: "var(--muted)", marginTop: 2 }}><span>−10세</span><span>실제 나이</span><span>+10세</span></div>
    </div>
  );
}

export function Page3Disease({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const list = r.disease.list;
  const top = list[0];
  const mets = list.find((d) => d.code === "METS");
  const g = r.disease.causeGraph;
  const causes = g.causes.slice(0, 9);
  const dis = g.diseases;
  const cy = (i: number, n: number, h: number) => (h / (n + 1)) * (i + 1);
  const H = Math.max(160, causes.length * 22 + 14);
  const left = [list[1], list[3]].filter(Boolean), right = [list[2], list[4]].filter(Boolean);

  return (
    <Page r={r} n={3} total={total} icon="heart" title="질환별 위험 나이"
      lead={<>같은 나이 평균과 비교해 몇 살 더 늙은 위험인지 보여줍니다. 번호는 위험 순서이며{top && top.delta > 0 ? <>, <b className="fg-risk">{top.name} {signed(top.delta)}</b>가 가장 높습니다</> : ""}.</>}>
      <div className="box tint r-row" style={{ display: "flex", gap: 10, alignItems: "center", padding: 10 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>{[list[0], ...left].filter(Boolean).slice(0, 3).map((d) => <DiseaseCard key={d.code} d={d} />)}</div>
        <div className="screen-hide-sm" style={{ flex: "0 0 120px", display: "flex", justifyContent: "center" }}><Body /></div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>{right.map((d) => <DiseaseCard key={d.code} d={d} />)}
          <div style={{ fontSize: 10.5, color: "var(--muted)", background: "#fff", borderRadius: 10, padding: "8px 10px" }}>인체도는 위험 부위 위치를 보여주는 그림입니다(뇌·심장·복부). 내 체형은 7쪽에서 확인하세요.</div>
        </div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="h2"><Icon name="search" /> 질환별로 위험을 올리고 내린 지표 <span className="note">질환 나이 = Σ(지표 나이 × 비중) — 비중은 논문 위험비로 정한 가중치</span></div>
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
          {mets?.metsCriteria && (
            <div className="box" style={{ padding: "8px 10px", background: "#fffaf7", borderColor: "var(--risk-line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><b style={{ fontSize: 13.5 }}>대사증후군 5가지 기준</b><span className="fg-risk" style={{ fontWeight: 800, fontSize: 13 }}>{mets.metsCount}/5</span></div>
              <div style={{ fontSize: 11, color: mets.metsCount! >= 3 ? "var(--risk)" : "var(--muted)", marginBottom: 4 }}>{mets.metsCount! >= 3 ? `${mets.metsCount}개 해당 — 대사증후군에 해당합니다` : "3개 이상이면 대사증후군"}</div>
              {mets.metsCriteria.map((c) => (
                <div key={c.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, padding: "2px 0" }}>
                  <span>{c.hit ? "●" : "○"} {c.name}</span><span className="muted">{c.value}</span><span className={`chip ${c.hit ? "risk" : "ok"}`}>{c.hit ? "해당" : "정상"}</span>
                </div>
              ))}
              <div style={{ fontSize: 9.5, color: "var(--muted)", marginTop: 4 }}>허리 {r.person.sex === "M" ? 90 : 85}cm↑ · 혈압 130/85↑ · 중성지방 150↑ · HDL {r.person.sex === "M" ? 40 : 50}↓ · 공복혈당 100↑ (또는 복약)</div>
            </div>
          )}
          {list.filter((d) => d.code !== "CVD").map((d) => (
            <div key={d.code} className="box" style={{ padding: "8px 10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <b style={{ fontSize: 13.5 }}>{d.name}<Cite ids={d.citationIds} refIndex={refIndex} /></b>
                <span className={`fg-${d.level}`} style={{ fontWeight: 800, fontSize: 14 }}>{signed(d.delta)}</span>
              </div>
              {d.factors.filter((f) => f.years !== 0 || f.present).sort((a, b) => b.years - a.years).slice(0, 4).map((f) => (
                <div key={f.code} style={{ display: "grid", gridTemplateColumns: "1fr 76px 40px", gap: 4, fontSize: 11.5, padding: "2px 0", alignItems: "center" }}>
                  <span style={{ color: f.years > 0 ? "var(--ink)" : "var(--muted)" }}>{f.display}</span>
                  <span style={{ fontSize: 10, color: "var(--muted)", textAlign: "right", whiteSpace: "nowrap" }}>{signed(f.indicatorYears)}×{Math.round(f.weightShare * 100)}%</span>
                  <b className={f.years > 0 ? "fg-risk" : "fg-ok"} style={{ textAlign: "right" }}>{signed(f.years)}</b>
                </div>
              ))}
              {d.factors.every((f) => f.years === 0) && <div className="small muted">해당하는 위험요인이 없습니다.</div>}
              {d.insight && <div style={{ marginTop: 4, fontSize: 11, color: "var(--accent-ink)", background: "var(--accent-bg)", borderRadius: 6, padding: "4px 8px" }}>{d.insight}</div>}
            </div>
          ))}
        </div>
      </div>

      {g.topCause && dis.length > 0 && (
        <div className="box" style={{ border: "2px solid var(--risk-bar)", background: "#fffdfc" }}>
          <div className="h2" style={{ color: "var(--risk)" }}><Icon name="target" color="var(--risk)" /> 내 수치 중 위험을 올린 원인 <span className="note">선이 많이 모이는 원인부터 바꾸면 여러 질환이 함께 내려갑니다</span></div>
          <p style={{ margin: "4px 0 8px", fontSize: 13, fontWeight: 700 }}>
            <span className="fg-risk">{g.topCause.display}</span>{g.topCause.diseases.length > 1 ? `은(는) ${g.topCause.diseases.length}개 질환에 연결된 공통 원인입니다 — ${g.topCause.label} 관리가 1순위입니다.` : "이(가) 가장 큰 원인입니다."}
          </p>
          <svg viewBox={`0 0 700 ${H}`} width="100%" role="img" aria-label="원인과 질환 연결도">
            {causes.map((c, i) => dis.map((d, j) => c.diseases.includes(d.code) ? (
              <path key={`${c.code}-${d.code}`} d={`M150 ${cy(i, causes.length, H)} C 300 ${cy(i, causes.length, H)}, 330 ${cy(j, dis.length, H)}, 450 ${cy(j, dis.length, H)}`}
                stroke={i === 0 ? "#d0342c" : "#b9a3e0"} strokeWidth={i === 0 ? 3.5 : 1.4} fill="none" opacity={i === 0 ? 0.9 : 0.65} />
            ) : null))}
            {causes.map((c, i) => (
              <g key={c.code}>
                <rect x="4" y={cy(i, causes.length, H) - 10} width="146" height="20" rx="10" fill={i === 0 ? "#d0342c" : "#fff"} stroke={i === 0 ? "#d0342c" : "#d5c3ee"} />
                <text x="77" y={cy(i, causes.length, H) + 4} fontSize="11" textAnchor="middle" fill={i === 0 ? "#fff" : "#1f1b2e"} fontWeight={i === 0 ? 800 : 500}>{c.display}</text>
              </g>
            ))}
            {dis.map((d, j) => (
              <g key={d.code}>
                <rect x="450" y={cy(j, dis.length, H) - 24} width="150" height="48" rx="10" fill="#fff5f3" stroke="#f3b9b3" />
                <text x="462" y={cy(j, dis.length, H) - 5} fontSize="13" fontWeight="800" fill="#1f1b2e">{d.name}</text>
                <text x="462" y={cy(j, dis.length, H) + 14} fontSize="14" fontWeight="800" fill="#b93a0a">{signed(d.delta)}</text>
                <text x="592" y={cy(j, dis.length, H) + 14} fontSize="9.5" textAnchor="end" fill="#5a5468">원인 {d.causeCount}개</text>
                {d.advice && <>
                  <rect x="608" y={cy(j, dis.length, H) - 16} width="90" height="32" rx="6" fill="#fff" stroke="#d0342c" />
                  <text x="653" y={cy(j, dis.length, H) + 4} fontSize="9.5" textAnchor="middle" fill="#b93a0a" fontWeight="700">{d.advice.length > 11 ? d.advice.slice(0, 11) + "…" : d.advice}</text>
                </>}
              </g>
            ))}
          </svg>
        </div>
      )}
    </Page>
  );
}
