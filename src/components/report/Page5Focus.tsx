import type { ReportResult } from "@/lib/engine";
import type { CancerRisk } from "@/lib/engine/cancer";
import { Cite, Icon, Page } from "./ui";

function FocusCard({ c, refIndex }: { c: CancerRisk; refIndex: Record<string, number> }) {
  return (
    <div className="box" style={{ display: "flex", flexDirection: "column", gap: 5, padding: "10px 12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 40, height: 40, borderRadius: 12, background: "var(--risk-bg)", display: "grid", placeItems: "center" }}><Icon name={c.icon ?? "dot"} size={22} color="var(--risk)" /></span>
        <b style={{ fontSize: 17 }}>{c.name}<Cite ids={c.citationIds} refIndex={refIndex} /></b>
        <div style={{ marginLeft: "auto", textAlign: "right" }}><span className="fg-risk" style={{ fontSize: 24, fontWeight: 800 }}>{c.rr}</span><span className="fg-risk" style={{ fontWeight: 800 }}>배</span><div style={{ fontSize: 9.5, color: "var(--muted)" }}>평균 1.0 대비</div></div>
      </div>
      <div style={{ fontSize: 10.5, color: "var(--muted)" }}>위험 요인 (● 빨간색 = 나에게 해당)</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {c.present.map((p) => <span key={p.code} className="chip risk">● {p.label}</span>)}
        {c.absent.slice(0, 4).map((p) => <span key={p.code} className="chip dim">{p.label}</span>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "54px 1fr", gap: "3px 6px", fontSize: 11.5, lineHeight: 1.45 }}>
        {c.symptoms && <><span className="muted"><Icon name="alert" size={12} /> 증상</span><span>{c.symptoms}</span></>}
        {c.lowerTips && <><span className="muted"><Icon name="check" size={12} /> 낮추기</span><span>{c.lowerTips}</span></>}
        {c.foods && <><span className="muted"><Icon name="leaf" size={12} /> 음식</span><span style={{ color: "#2f7d32" }}>{c.foods}</span></>}
        {c.screening && <><span className="muted"><Icon name="scope" size={12} /> 검사</span><span>{c.screening}</span></>}
      </div>
    </div>
  );
}

function Venn({ r }: { r: ReportResult }) {
  const f = r.cancer.focus;
  if (f.length < 2) return null;
  const C = [{ x: 105, y: 78 }, { x: 175, y: 78 }, { x: 140, y: 138 }].slice(0, f.length);
  const colors = ["#f3b9b3", "#f6d4ad", "#c9d6fa"];
  const zones = r.cancer.sharedFactors;
  const center = zones.filter((z) => z.cancers.length === f.length).map((z) => z.label);
  return (
    <svg viewBox="0 0 280 210" width="100%" style={{ maxWidth: 230 }} role="img" aria-label="주의할 암들이 함께 가진 위험 요인">
      {C.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r="62" fill={colors[i]} fillOpacity="0.35" stroke={colors[i]} strokeWidth="2" />)}
      {C.map((c, i) => <text key={`t${i}`} x={c.x + (i === 0 ? -40 : i === 1 ? 40 : 0)} y={i === 2 ? c.y + 74 : c.y - 66} fontSize="11" fontWeight="800" textAnchor="middle" fill="#1f1b2e">{f[i].name}</text>)}
      {center.length > 0 && <><rect x="105" y="92" width="70" height="20" rx="10" fill="#d0342c" /><text x="140" y="106" fontSize="10.5" textAnchor="middle" fill="#fff" fontWeight="800">{center.slice(0, 2).join("·")}</text></>}
      {f.map((fc, i) => {
        const only = zones.filter((z) => z.cancers.length === 1 && z.cancers[0] === fc.code).map((z) => z.label).slice(0, 3);
        const pos = [{ x: 80, y: 70 }, { x: 200, y: 70 }, { x: 140, y: 170 }][i];
        return only.map((t, j) => <text key={`${i}${t}`} x={pos.x} y={pos.y + j * 13} fontSize="9.5" textAnchor="middle" fill="#3a3546">{t}</text>);
      })}
      {zones.filter((z) => z.cancers.length === 2 && f.length === 3).slice(0, 3).map((z, i) => {
        const a = f.findIndex((x) => x.code === z.cancers[0]), b = f.findIndex((x) => x.code === z.cancers[1]);
        const x = (C[a].x + C[b].x) / 2, y = (C[a].y + C[b].y) / 2 + (a + b === 1 ? -22 : 10);
        return <text key={z.group} x={x} y={y + i * 0} fontSize="9.5" textAnchor="middle" fill="#3a3546" fontWeight="700">{z.label}</text>;
      })}
    </svg>
  );
}

export function Page5Focus({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const c = r.cancer;
  const age = r.person.age;
  const A0 = 40, A1 = 75;
  const x = (a: number) => `${((Math.max(A0, Math.min(A1, a)) - A0) / (A1 - A0)) * 100}%`;
  const NAMES = Object.fromEntries(c.list.map((x) => [x.code, x.name]));
  return (
    <Page r={r} n={5} total={total} icon="shield" title={`특히 주의할 암${c.focus.length ? ` ${c.focus.length}가지` : ""}`}
      lead={c.focus.length ? <>평균보다 위험이 높은 암입니다. <b className="fg-risk">빨간색으로 표시된 내 위험 요인</b>부터 줄이세요.</> : "평균보다 뚜렷하게 높은 암은 없습니다. 지금의 생활습관과 정기 검진을 유지하세요."}>
      <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
        {c.focus.map((fc) => <FocusCard key={fc.code} c={fc} refIndex={refIndex} />)}
        {c.focus.length >= 2 && (
          <div className="box tint" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <b style={{ fontSize: 14 }}>한 번에 함께 낮추기</b>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>{c.focus.length}가지 암에 겹치는 나의 위험 요인</div>
            <div style={{ display: "flex", justifyContent: "center" }}><Venn r={r} /></div>
            {c.jointActions.map((a) => (
              <div key={a.title} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #e9e2f3", paddingTop: 4, fontSize: 12 }}>
                <span><b>{a.title}</b><br /><span className="muted" style={{ fontSize: 10.5 }}>{a.cancers.map((k) => NAMES[k]).join("·")} ↓</span></span>
                <span style={{ color: "var(--risk-bar)", letterSpacing: 1 }}>{"●".repeat(a.cancers.length)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {c.screening.length > 0 && (
        <div className="box">
          <div className="h2"><Icon name="calendar" /> 나의 검진 일정 <span className="note">진한 색 = {r.person.name}님 위험도에 맞춘 권장 주기<Cite ids={["CAN-17"]} refIndex={refIndex} /></span></div>
          <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 8, marginTop: 10, fontSize: 11 }}>
            <span />
            <div style={{ position: "relative", height: 26 }}>
              {[40, 45, 50, 55, 60, 65, 70, 75].map((a) => <span key={a} style={{ position: "absolute", left: x(a), transform: "translateX(-50%)", color: "var(--muted)", fontSize: 10 }}>{a}세</span>)}
              <span style={{ position: "absolute", left: x(age), top: 12, transform: "translateX(-50%)", background: "var(--accent)", color: "#fff", borderRadius: 6, padding: "0 6px", fontWeight: 700, fontSize: 10 }}>지금 {age}</span>
            </div>
            {c.screening.map((s) => (
              <div key={s.code} style={{ display: "contents" }}>
                <b style={{ fontSize: 12.5, alignSelf: "center" }}>{s.name}</b>
                <div style={{ position: "relative", height: 24 }}>
                  <div style={{ position: "absolute", left: x(age), top: 0, bottom: 0, borderLeft: "2px dashed var(--accent)" }} />
                  {s.high ? (
                    <div style={{ position: "absolute", left: x(age), right: 0, top: 2, bottom: 2, background: "var(--risk-bar)", color: "#fff", borderRadius: 6, fontSize: 10.5, fontWeight: 700, display: "flex", alignItems: "center", paddingLeft: 8 }}>{s.highLabel}</div>
                  ) : (
                    <div style={{ position: "absolute", left: x(Math.max(s.baseFrom, A0)), right: s.baseTo ? `calc(100% - ${x(s.baseTo)})` : 0, top: 2, bottom: 2, background: "#e9dcfb", color: "var(--accent-ink)", borderRadius: 6, fontSize: 10.5, display: "flex", alignItems: "center", paddingLeft: 8 }}>{s.baseLabel}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 8 }}>증상이 없어도 정기 검진은 받으세요. 검사 주기는 담당 의사와 최종 결정합니다.</div>
        </div>
      )}
    </Page>
  );
}
