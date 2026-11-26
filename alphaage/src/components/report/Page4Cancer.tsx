import type { ReportResult } from "@/lib/engine";
import { Cite, Icon, Page } from "./ui";

export function Page4Cancer({ r, refIndex, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const c = r.cancer;
  const max = Math.max(6, Math.ceil(Math.max(...c.list.map((x) => x.rr ?? 0), 1)));
  const pct = (v: number) => `${(Math.min(v, max) / max) * 100}%`;
  const high = c.list.filter((x) => (x.rr ?? 0) >= 2), mid = c.list.filter((x) => (x.rr ?? 0) > 1 && (x.rr ?? 0) < 2), low = c.list.filter((x) => (x.rr ?? 0) <= 1);
  const refsHere = [...new Set(c.list.flatMap((x) => x.citationIds))].map((id) => ({ id, n: refIndex[id] })).filter((x) => x.n).sort((a, b) => a.n - b.n);
  const citeText = Object.fromEntries(r.citations.map((x) => [x.id, x]));

  if (!c.eligible) {
    return (
      <Page r={r} n={4} total={total} icon="scope" title="암 위험 한눈에">
        <div className="alert info">{c.message}</div>
      </Page>
    );
  }
  return (
    <Page r={r} n={4} total={total} icon="scope" title="암 위험 한눈에"
      lead={<>같은 나이·성별 평균을 <b>1.0</b>(검은 선)으로 볼 때 내 위험이 몇 배인지 보여줍니다.{high.length > 0 && <> <b className="fg-risk">{high.map((x) => `${x.name} ${x.rr}배`).join(", ")}</b>가 평균의 2배를 넘습니다.</>}</>}>
      <div className="box" style={{ padding: "14px 16px 8px" }}>
        {c.list.map((x) => (
          <div key={x.code} style={{ display: "grid", gridTemplateColumns: "150px 1fr 54px 76px", gap: 10, alignItems: "center", padding: "3px 0" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 700 }}>
              <span style={{ width: 24, height: 24, borderRadius: 99, background: "var(--accent-bg)", display: "grid", placeItems: "center" }}><Icon name={x.icon ?? "dot"} size={14} color="var(--accent)" /></span>
              <span style={{ lineHeight: 1.1 }}>{x.name}<br /><span style={{ fontSize: 9, fontWeight: 400 }}><Cite ids={x.citationIds} refIndex={refIndex} /></span></span>
            </span>
            <div className="track" style={{ height: 7 }}>
              <div className={`fill bar-${x.level === "mid" ? "mid" : x.level}`} style={{ width: pct(x.rr ?? 0) }} />
              <div className="tick" style={{ left: pct(1) }} />
            </div>
            <b className={`fg-${x.level}`} style={{ fontSize: 15, textAlign: "right" }}>{x.rr}배</b>
            <span className={`chip ${x.level}`} style={{ justifyContent: "center" }}>{x.levelLabel}</span>
          </div>
        ))}
        <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 54px 76px", gap: 10, fontSize: 10, color: "var(--muted)" }}>
          <span /><div style={{ position: "relative", height: 14 }}><span style={{ position: "absolute", left: 0 }}>0배</span><span style={{ position: "absolute", left: pct(1), transform: "translateX(-50%)", fontWeight: 700, color: "var(--ink)" }}>평균 1.0</span><span style={{ position: "absolute", left: pct(max / 2), transform: "translateX(-50%)" }}>{max / 2}배</span><span style={{ position: "absolute", right: 0 }}>{max}배</span></div>
        </div>
        <div style={{ fontSize: 10.5, color: "var(--muted)", marginTop: 4 }}>표시 단계: 낮음 · 다소 낮음 · 평균 · 다소 높음 · 높음 — 기간: {[...new Set(c.list.map((x) => x.period).filter(Boolean))].join(" / ")} 기준</div>
      </div>

      <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
        <div className="box" style={{ background: "var(--risk-bg)", border: 0 }}><div className="fg-risk" style={{ fontSize: 12, fontWeight: 700 }}>평균의 2배 이상</div><b style={{ fontSize: 14 }}>{high.map((x) => x.name).join(" · ") || "없음"}</b><div style={{ fontSize: 11.5, color: "var(--ink-2)" }}>생활습관 개선과 정기 검진이 꼭 필요합니다. 다음 장에 정리했습니다.</div></div>
        <div className="box" style={{ background: "var(--warn-bg)", border: 0 }}><div style={{ fontSize: 12, fontWeight: 700, color: "var(--warn)" }}>평균보다 약간 높음</div><b style={{ fontSize: 14 }}>{mid.map((x) => x.name).join(" · ") || "없음"}</b><div style={{ fontSize: 11.5, color: "var(--ink-2)" }}>위험 요인을 줄이고 검진 주기를 지키세요.</div></div>
        <div className="box" style={{ background: "var(--ok-bg)", border: 0 }}><div className="fg-ok" style={{ fontSize: 12, fontWeight: 700 }}>평균 이하</div><b style={{ fontSize: 14 }}>{low.map((x) => x.name).join(" · ") || "없음"}</b><div style={{ fontSize: 11.5, color: "var(--ink-2)" }}>현재는 낮지만 생활습관이 바뀌면 올라갈 수 있습니다.</div></div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="h2"><Icon name="search" /> 어떤 습관이 어떤 암에 영향을 주나요?</div>
        {c.habitImpacts[0] && <div style={{ fontSize: 12.5, color: "var(--ink-2)", marginTop: -4 }}>영향을 주는 암이 많은 요인부터 바꾸면 여러 암 위험이 함께 내려갑니다. <b className="fg-risk">{c.habitImpacts[0].label} 하나만 바꿔도 {c.habitImpacts[0].cancers.length}개 암</b>의 위험이 함께 줄어듭니다.</div>}
        <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 6 }}>
          {c.habitImpacts.slice(0, 6).map((h, i) => (
            <div key={h.group} className="box" style={{ padding: "7px 10px", ...(i < 3 ? { borderColor: "var(--risk-line)", background: "#fffaf7" } : {}) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Icon name={h.icon} size={18} color={i < 3 ? "var(--risk)" : "var(--accent)"} />
                <b style={{ fontSize: 13 }}>{h.label}</b>
                {i < 3 && <span className="chip risk" style={{ padding: "0 6px", fontSize: 10 }}>먼저 {i + 1}</span>}
                <b className="fg-risk" style={{ marginLeft: "auto", fontSize: 15 }}>{h.cancers.length}개</b>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3, marginTop: 4 }}>{h.cancers.map((x) => <span key={x.code} className={`chip ${x.level}`} style={{ padding: "0 6px" }}>{x.name}</span>)}</div>
            </div>
          ))}
        </div>
        {c.lifestyleOnly.length > 0 && <div style={{ fontSize: 11, color: "var(--muted)" }}>※ {c.lifestyleOnly.map((x) => x.name).join(", ")}은(는) 한국인 예측모델이 없어 위험도 대신 생활습관 안내만 드립니다: {c.lifestyleOnly.map((x) => x.lowerTips).join(" / ")}</div>}
      </div>

      <div className="box" style={{ padding: "10px 12px", background: "#faf9fc" }}>
        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>논문 근거 <span className="muted" style={{ fontWeight: 400 }}>— 위험도 계산에 쓴 한국인 코호트·메타분석</span></div>
        <ol className="refs">
          {refsHere.slice(0, 12).map(({ id, n }) => <li key={id}><b>[{n}]</b> {citeText[id]?.text}{citeText[id] && !citeText[id].checked && " (서지 확인 중)"}</li>)}
        </ol>
      </div>
    </Page>
  );
}
