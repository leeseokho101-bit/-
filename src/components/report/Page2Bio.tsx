import type { ReportResult } from "@/lib/engine";
import { Cite, Icon, Legend, Page, signed, type L } from "./ui";

const BAND_BG: Record<string, string> = { ok: "#c9d6fa", mid: "#e0dce7", warn: "#f6d4ad", risk: "#f3b9b3" };
const BAND_ON: Record<string, string> = { ok: "var(--ok-bar)", mid: "var(--mid-bar)", warn: "var(--warn-bar)", risk: "var(--risk-bar)" };
const DOMAIN_TINT: Record<string, { bg: string; line: string; icon: string }> = {
  BODY: { bg: "#fff5f3", line: "#f3cfc6", icon: "body" }, VASCULAR: { bg: "#fff5f3", line: "#f3cfc6", icon: "heart" },
  LIVER: { bg: "#fff8ee", line: "#f5dcb6", icon: "liver" }, KIDNEY: { bg: "#f3f6ff", line: "#cfdcfb", icon: "kidney" },
};
const tintFor = (d: string, l: L) => (l === "ok" ? DOMAIN_TINT.KIDNEY : l === "warn" ? DOMAIN_TINT.LIVER : l === "mid" ? { bg: "#f7f6fa", line: "#e4deec" } : DOMAIN_TINT.BODY);

export function Page2Bio({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const b = r.bio;
  const ages = [b.chronoAge, b.bioAge, ...b.domains.map((d) => d.age)];
  const lo = Math.floor(Math.min(...ages) - 1), hi = Math.ceil(Math.max(...ages) + 1);
  const x = (a: number) => `${((a - lo) / (hi - lo)) * 100}%`;
  return (
    <Page r={r} n={2} total={total} icon="body" title="생체나이 세부 지표" lead="장기별로 나이가 몇 살인지 먼저 보고, 아래에서 어떤 수치가 그 나이를 올렸는지(+) 내렸는지(−) 확인하세요.">
      <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 10 }}>
        {b.domains.map((d) => {
          const t = tintFor(d.domain, d.level);
          return (
            <div key={d.domain} className="box" style={{ background: t.bg, borderColor: t.line, display: "flex", gap: 10, alignItems: "center", padding: "9px 12px" }}>
              <Icon name={DOMAIN_TINT[d.domain].icon} size={26} color={`var(--${d.level === "ok" ? "ok" : d.level === "warn" ? "warn-bar" : d.level === "mid" ? "mid" : "risk-bar"})`} />
              <div><div style={{ fontSize: 13, fontWeight: 700 }}>{d.name} 나이</div>
                <div className={`fg-${d.level}`} style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>{d.age}<span style={{ fontSize: 13 }}>세</span></div>
                <div className={`fg-${d.level}`} style={{ fontSize: 11.5, fontWeight: 700 }}>{signed(d.delta)} · {d.levelLabel}</div></div>
            </div>
          );
        })}
      </div>

      <div className="box" style={{ padding: "22px 18px 8px" }}>
        <div style={{ position: "relative", height: 46 }}>
          <div className="track" style={{ position: "absolute", left: 0, right: 0, top: 20 }}>
            <div className="fill" style={{ left: x(Math.min(b.chronoAge, ...b.domains.map((d) => d.age))), width: `calc(${x(Math.max(...b.domains.map((d) => d.age)))} - ${x(Math.min(b.chronoAge, ...b.domains.map((d) => d.age)))})`, background: "linear-gradient(90deg,#2f55d4,#e8730c,#d0342c)", opacity: 0.85 }} />
          </div>
          <div style={{ position: "absolute", left: x(b.chronoAge), top: -16, transform: "translateX(-50%)", fontSize: 11, fontWeight: 800, whiteSpace: "nowrap" }}>실제 나이 {b.chronoAge}</div>
          <div style={{ position: "absolute", left: x(b.chronoAge), top: 2, bottom: 6, borderLeft: "2px dashed #1f1b2e" }} />
          <div style={{ position: "absolute", left: x(b.bioAge), top: -16, transform: "translateX(-50%)", fontSize: 11, fontWeight: 800, color: "var(--accent)", whiteSpace: "nowrap", marginTop: b.bioAge === b.chronoAge ? -14 : 0 }}>생체 나이 {b.bioAge}</div>
          <div style={{ position: "absolute", left: x(b.bioAge), top: 2, bottom: 6, borderLeft: "2px solid var(--accent)" }} />
          {[...new Set(b.domains.map((d) => d.age))].map((age, i) => {
            const same = b.domains.filter((d) => d.age === age);
            const lv = same[0].level;
            return (
              <div key={age} style={{ position: "absolute", left: x(age), top: 15, transform: "translateX(-50%)", textAlign: "center" }}>
                <div style={{ width: 14, height: 14, borderRadius: 99, background: BAND_ON[lv], border: "2.5px solid #fff", margin: "0 auto", boxShadow: "0 0 0 1px #0002" }} />
                <div className={`fg-${lv}`} style={{ fontSize: 10.5, fontWeight: 700, whiteSpace: "nowrap", marginTop: i % 2 ? 12 : 0 }}>{same.map((d) => d.name).join("·")} {age}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--muted)", marginTop: 8 }}>
          {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((a) => <span key={a}>{a}세</span>)}
        </div>
      </div>
      <Legend />

      <div style={{ display: "grid", gridTemplateColumns: "92px 1fr", fontSize: 11, color: "var(--muted)", fontWeight: 700, padding: "0 4px" }}>
        <span />
        <div style={{ display: "grid", gridTemplateColumns: "128px 80px 1fr 96px 46px", gap: 8 }}><span>지표</span><span>내 수치</span><span>내 구간 (▼)</span><span style={{ gridColumn: "span 2" }}>같은 나이 평균 대비 (−10 ← 0 → +10)</span></div>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {b.domains.map((d) => {
          const rows = b.indicators.filter((i) => i.domain === d.domain);
          if (!rows.length) return null;
          const t = tintFor(d.domain, d.level);
          return (
            <div key={d.domain} style={{ display: "grid", gridTemplateColumns: "92px 1fr", border: `1px solid ${t.line}`, borderRadius: 12, overflow: "hidden" }}>
              <div style={{ background: t.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, padding: 8, textAlign: "center" }}>
                <Icon name={DOMAIN_TINT[d.domain].icon} size={20} color="var(--accent)" />
                <div style={{ fontSize: 12, fontWeight: 700 }}>{d.name} 나이</div>
                <div className={`fg-${d.level}`} style={{ fontSize: 17, fontWeight: 800 }}>{d.age}세</div>
                <span className={`chip ${d.level}`}>{signed(d.delta)} {d.levelLabel}</span>
              </div>
              <div>
                {rows.map((ind) => (
                  <div key={ind.code} style={{ display: "grid", gridTemplateColumns: "128px 80px 1fr 96px 46px", gap: 8, alignItems: "center", padding: "4px 10px", borderBottom: "1px dashed #ece6f4" }}>
                    <div style={{ lineHeight: 1.2 }}><div style={{ fontSize: 13, fontWeight: 700 }}>{ind.name}</div>{(ind.subName || !ind.inComposite) && <div style={{ fontSize: 10, color: "var(--muted)" }}>{ind.subName}{!ind.inComposite && <span className="chip dim" style={{ marginLeft: ind.subName ? 4 : 0, padding: "0 6px" }} title={ind.note}>표시만</span>}</div>}</div>
                    <div style={{ textAlign: "right" }}><b style={{ fontSize: 15 }}>{ind.display}</b> <span style={{ fontSize: 10, color: "var(--muted)" }}>{ind.unit}</span>{ind.mean != null && <div style={{ fontSize: 9.5, color: "var(--muted)", lineHeight: 1.1 }}>평균 {ind.mean}</div>}</div>
                    <div>
                      <div style={{ position: "relative", height: 10 }}><span style={{ position: "absolute", left: `${ind.markerPct}%`, transform: "translateX(-50%)", fontSize: 10, lineHeight: 1 }}>▼</span></div>
                      <div style={{ display: "grid", gridTemplateColumns: `repeat(${ind.bands.length}, 1fr)`, gap: 2 }}>
                        {ind.bands.map((bd, i) => (
                          <div key={bd.label + i} style={{ textAlign: "center" }}>
                            <div style={{ height: 6, borderRadius: 3, background: i === ind.bandIndex ? BAND_ON[bd.level] : BAND_BG[bd.level] }} />
                            <div style={{ fontSize: 9.5, color: i === ind.bandIndex ? "var(--ink)" : "var(--muted)", fontWeight: i === ind.bandIndex ? 800 : 400 }}>{bd.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="track" style={{ height: 6 }}>
                      <div className="tick" style={{ left: "50%", top: -3, bottom: -3 }} />
                      <div className={`fill bar-${ind.level === "mid" ? "mid" : ind.level}`} style={ind.delta >= 0 ? { left: "50%", width: `${(Math.min(10, ind.delta) / 10) * 50}%` } : { right: "50%", width: `${(Math.min(10, -ind.delta) / 10) * 50}%` }} />
                    </div>
                    <b className={`fg-${ind.level}`} style={{ fontSize: 13, textAlign: "right", whiteSpace: "nowrap" }}>{signed(ind.delta)}</b>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p style={{ margin: 0, fontSize: 10.5, color: "var(--muted)" }}>
        산출 방법: 지표마다 같은 성별·같은 나이의 평균·표준편차(국민건강보험공단 한국인 참조표준)와 비교해 z 점수를 구하고, 표준정규분포로 나이 차이(=20×(백분위−0.5))로 바꿉니다. 평균이면 0세, 평균보다 1 표준편차 높으면 약 +6.8세이며 최대 ±10세입니다. 복용약으로 보정하지 않고 측정값 그대로 비교하며, 영역·종합 생체나이는 지표 나이의 가중평균(±10세)입니다.<Cite ids={["BIO-1", "BIO-2", "BIO-3"]} refIndex={refIndex} />
      </p>
    </Page>
  );
}
