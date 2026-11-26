import type { ReportResult } from "@/lib/engine";
import type { PriorityItem } from "@/lib/engine/priorities";
import { RISK_YEARS } from "@/lib/engine/bioAge";
import { Cite, Icon, Legend, Page, signed, type L } from "./ui";

const LV_COLOR: Record<L, string> = { ok: "var(--ok-bar)", mid: "var(--mid-bar)", warn: "var(--warn-bar)", risk: "var(--risk-bar)" };

function Gauge({ delta }: { delta: number }) {
  const R = 92, cx = 110, cy = 104;
  const pt = (v: number, r = R) => { const t = Math.PI * (1 - (Math.max(-10, Math.min(10, v)) + 10) / 20); return [cx + r * Math.cos(t), cy - r * Math.sin(t)]; };
  const arc = (a: number, b: number, color: string) => {
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    return <path d={`M${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2}`} stroke={color} strokeWidth="16" fill="none" />;
  };
  const [nx, ny] = pt(delta, R - 26);
  return (
    <svg viewBox="0 0 220 124" width="196" height="110" role="img" aria-label={`생체나이 차이 ${signed(delta)}`}>
      {arc(-10, -0.5, "#6f8ee8")}{arc(-0.3, RISK_YEARS - 0.2, "#f0b062")}{arc(RISK_YEARS, 10, "#e26a5f")}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#1f1b2e" strokeWidth="5" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="9" fill="#1f1b2e" />
      <text x="16" y="122" fontSize="10" fill="#5a5468">−10세</text><text x="176" y="122" fontSize="10" fill="#5a5468">+10세</text>
      <text x={cx} y="10" fontSize="10" fill="#5a5468" textAnchor="middle">실제 나이</text>
    </svg>
  );
}

function Pentagon({ items, count }: { items: { name: string; value: string; hit: boolean }[]; count: number }) {
  const cx = 70, cy = 66, R = 44;
  const pts = items.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / items.length; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
  return (
    <svg viewBox="0 0 140 130" width="138" height="128" role="img" aria-label={`대사증후군 5개 기준 중 ${count}개 해당`}>
      <polygon points={pts.map((p) => p.join(",")).join(" ")} fill="#fdeeea" stroke="#e8b4a6" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="7" fill={items[i].hit ? "#d0342c" : "#c9c4d3"} />
          {items[i].hit && <path d={`M${x - 3} ${y} l2 2.4 4-4.4`} stroke="#fff" strokeWidth="1.6" fill="none" />}
          <text x={x + (x < cx - 5 ? -10 : x > cx + 5 ? 10 : 0)} y={y + (y < cy - 20 ? -11 : 18)} fontSize="9" textAnchor={x < cx - 5 ? "end" : x > cx + 5 ? "start" : "middle"} fill="#3a3546">{items[i].name} {items[i].value}</text>
        </g>
      ))}
      <text x={cx} y={cy + 4} fontSize="16" fontWeight="800" textAnchor="middle" fill="#b93a0a">{count}/5</text>
      <text x={cx} y={cy + 16} fontSize="7.5" textAnchor="middle" fill="#5a5468">기준 해당</text>
    </svg>
  );
}

function TopCard({ it, i }: { it: PriorityItem; i: number }) {
  const tone = it.kind === "IMPORTANCE" ? "ok" : it.level === "risk" ? "risk" : "warn";
  return (
    <div className="box" style={{ background: tone === "ok" ? "#fbfcff" : "#fffaf7", borderColor: tone === "ok" ? "#cfdcfb" : "var(--risk-line)", display: "flex", flexDirection: "column", gap: 6, padding: "10px 12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 24, height: 24, borderRadius: 99, background: tone === "ok" ? "var(--ok)" : "var(--risk-bar)", color: "#fff", fontSize: 13, fontWeight: 800, display: "grid", placeItems: "center", flex: "none" }}>{i + 1}</span>
        <div><div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.2 }}>{it.title}</div><div className={`small fg-${tone}`} style={{ fontWeight: 700, fontSize: 12 }}>{it.subtitle}</div></div>
      </div>
      {it.cancer && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11.5 }}>
          <div>같은 나이 평균<div className="track" style={{ marginTop: 4 }}><div className="fill bar-mid" style={{ width: `${(1 / 6) * 100}%` }} /></div><div style={{ textAlign: "right", fontWeight: 800 }}>1.0배</div></div>
          <div>{"나"}<div className="track" style={{ marginTop: 4 }}><div className="fill bar-risk" style={{ width: `${Math.min(100, (it.cancer.rr / 6) * 100)}%` }} /></div><div className="fg-risk" style={{ textAlign: "right", fontWeight: 800 }}>{it.cancer.rr}배</div></div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{it.cancer.factors.slice(0, 5).map((f) => <span key={f} className="chip risk">{f}</span>)}</div>
        </div>
      )}
      {it.mets && <div style={{ display: "flex", justifyContent: "center" }}><Pentagon items={it.mets.criteria} count={it.mets.count} /></div>}
      {!it.mets && it.disease && (
        <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: "var(--ink-2)" }}>{it.disease.causes.map((c) => <li key={c}>{c}</li>)}</ul>
      )}
      {it.control && (() => {
        const c = it.control!; const pos = (v: number) => `${((v - c.min) / (c.max - c.min)) * 100}%`;
        return (
          <div style={{ fontSize: 11.5 }}>
            <div style={{ fontWeight: 700 }}>{c.metric} ({c.unit})</div>
            <div style={{ position: "relative", height: 34, marginTop: 4 }}>
              <div style={{ position: "absolute", left: pos(c.value), top: 0, transform: "translateX(-50%)", fontWeight: 800, color: "var(--risk)" }}>{c.value}▼</div>
              <div className="track" style={{ position: "absolute", left: 0, right: 0, top: 22 }}>
                <div className="fill bar-ok" style={{ left: 0, width: pos(c.target) }} /><div className="fill bar-risk" style={{ left: pos(c.target), right: 0 }} />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}><span>{c.min}</span><span>목표 {c.target} 미만</span><span>{c.max}</span></div>
            {c.med && <div style={{ marginTop: 4, display: "flex", justifyContent: "space-between" }}><span><Icon name="pill" size={14} /> {c.med} 복용 중</span><b className="fg-risk">목표까지 −{c.gap}</b></div>}
          </div>
        );
      })()}
      <div style={{ fontSize: 12, lineHeight: 1.5, color: "var(--ink-2)" }}>{it.detail}{it.related && <><br /><span className="fg-risk">{it.related}</span></>}</div>
      <div style={{ marginTop: "auto", fontSize: 12.5, fontWeight: 700, color: tone === "ok" ? "var(--ok)" : "var(--risk)", background: tone === "ok" ? "var(--ok-bg)" : "var(--risk-bg)", borderRadius: 8, padding: "6px 10px" }}>{it.action}</div>
    </div>
  );
}

export function Page1Summary({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const b = r.bio;
  return (
    <Page r={r} n={1} total={total} icon="target" title={`${r.person.name}님의 건강 나이 리포트`} lead={r.summary}>
      <div className="box tint r-row" style={{ display: "flex", gap: 12, alignItems: "stretch", padding: 12 }}>
        <div className="box" style={{ flex: "0 0 232px", display: "flex", flexDirection: "column", alignItems: "center", gap: 0, padding: "10px 12px" }}>
          <Gauge delta={b.delta} />
          <div className="small muted">나의 생체 나이</div>
          <div style={{ fontSize: 40, fontWeight: 800, color: "var(--accent)", lineHeight: 1.05 }}>{b.bioAge}<span style={{ fontSize: 20 }}>세</span></div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>실제 나이 {b.chronoAge}세보다 <span className={`fg-${b.level}`}>{signed(b.delta)}</span></div>
          <div className="small muted" style={{ fontSize: 11.5, textAlign: "center" }}>같은 나이 100명 중 <b style={{ color: "var(--ink)" }}>{b.rank}번째</b> (1번째가 가장 건강)<Cite ids={["BIO-1", "BIO-3"]} refIndex={refIndex} /></div>
        </div>
        <div className="r-grid" style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
          {b.domains.map((d) => (
            <div key={d.domain} className="box" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "9px 12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <b style={{ fontSize: 14 }}><Icon name={{ BODY: "body", VASCULAR: "heart", LIVER: "liver", KIDNEY: "kidney" }[d.domain] ?? "dot"} size={15} color="var(--accent)" /> {d.name} 나이</b>
                <span className={`chip ${d.level}`}>{d.levelLabel}</span>
              </div>
              <div className={`fg-${d.level}`} style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{signed(d.delta)}</div>
              <div className="track"><div className="tick" style={{ left: "50%" }} /><div className="dot" style={{ left: `${50 + (Math.max(-10, Math.min(10, d.delta)) / 10) * 45}%`, background: LV_COLOR[d.level] }} /></div>
              <div style={{ fontSize: 11, color: "var(--muted)", background: "#f7f5fa", borderRadius: 6, padding: "4px 8px" }}>
                {d.raisedBy.length ? <>올린 지표: {d.raisedBy.map((x) => `${x.name} ${signed(x.delta)}`).join(" · ")}</> : "모든 지표가 나이보다 양호"}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Legend />

      <div className="stack" style={{ gap: 8 }}>
        <div className="h2"><Icon name="alert" color="var(--risk)" /> 가장 먼저 챙길 3가지 <span className="note">{r.priorities.allHealthy ? "모두 건강한 범위 — 중요한 순서대로 유지할 항목" : "위험이 큰 순서대로, 각각 무엇을 하면 되는지"}</span></div>
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10 }}>
          {r.priorities.top.map((it, i) => <TopCard key={it.code} it={it} i={i} />)}
        </div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="h2"><Icon name="check" color="var(--accent)" /> 오늘부터 바꿀 습관 <span className="note">논문 근거 콘텐츠에서 내 위험요인에 맞춰 골랐습니다</span></div>
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
          {r.priorities.habits.map((h) => (
            <div key={h.id} className="box" style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px" }}>
              <span style={{ width: 34, height: 34, borderRadius: 9, background: "var(--accent-bg)", display: "grid", placeItems: "center", flex: "none" }}><Icon name={h.icon ?? "check"} size={18} color="var(--accent)" /></span>
              <div style={{ minWidth: 0 }}><div style={{ fontSize: 13.5, fontWeight: 800 }}>{h.title}<Cite ids={h.citationIds} refIndex={refIndex} /></div><div style={{ fontSize: 11.5, color: "var(--muted)" }}>{h.subtitle}</div></div>
            </div>
          ))}
        </div>
      </div>

      <div className="stack" style={{ gap: 6 }}>
        <div className="small muted" style={{ fontSize: 11.5 }}>이 결과지가 만들어지는 흐름</div>
        <div className="flow">
          {[["검진·문진·복용약", "입력 데이터"], ["생체나이", "2쪽"], ["질환·암 위험", "3–5쪽"], ["약·영양·체형·식단", "6–7쪽"], ["진료비", "8쪽"]].map(([a, b], i, arr) => (
            <span key={a} style={{ display: "contents" }}><span className="step"><b>{a}</b>{b}</span>{i < arr.length - 1 && <span className="arrow">›</span>}</span>
          ))}
        </div>
      </div>
    </Page>
  );
}
