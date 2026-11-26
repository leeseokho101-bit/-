import type { ReportResult } from "@/lib/engine";
import { Icon, Page, won } from "./ui";

export function Page8Cost({ r, total }: { r: ReportResult; refIndex: Record<string, number>; total: number }) {
  const c = r.cost;
  const hMax = Math.max(...c.history.flatMap((h) => [h.mine ?? 0, h.sameAge, h.national ?? 0]), 1) * 1.15;
  const pMax = Math.max(...c.projection.map((p) => p.total), 1) * 1.15;
  const H = 150;
  return (
    <Page r={r} n={8} total={total} icon="won" title="진료비 분석"
      lead={<>같은 성별·연령대 평균 진료비와 비교하고, <b>현재 건강상태로 생길 수 있는 질환의 추가 진료비</b>를 더해 앞으로 5년 진료비를 예상합니다.</>}
      foot={<>예상 진료비 = 동일 연령대 평균(연 5% 증가) × 나의 진료비 비율 + 질환별 추가 진료비(같은 성·연령 대비 나의 위험도로 가중).</>}>
      <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="box">
          <div className="h2"><Icon name="calendar" /> 최근 3년 진료비</div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", height: H + 30, marginTop: 8 }}>
            {c.history.map((h) => (
              <div key={h.year} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: H }}>
                  {[[h.mine, "var(--accent)"], [h.sameAge, "#c4aef0"], [h.national, "#dcd8e3"]].map(([v, col], i) => (
                    <div key={i} style={{ width: 22, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                      {i === 0 && v != null && <span style={{ fontSize: 10, fontWeight: 800, color: "var(--accent)", whiteSpace: "nowrap" }}>{won(Number(v))}</span>}
                      <div style={{ width: "100%", height: `${((Number(v) || 0) / hMax) * 100}%`, background: String(col), borderRadius: "4px 4px 0 0" }} title={v != null ? won(Number(v)) : "자료 없음"} />
                    </div>
                  ))}
                </div>
                <span style={{ fontSize: 11, color: "var(--muted)" }}>{h.year}</span>
              </div>
            ))}
          </div>
          <div className="legend" style={{ marginTop: 6 }}><span style={{ color: "var(--accent)" }}>■</span> 나 <span style={{ color: "#c4aef0" }}>■</span> 동일 연령대 <span style={{ color: "#dcd8e3" }}>■</span> 전체 평균</div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 6 }}>
            {c.ratio != null ? <>동일 연령대보다 <span className={c.ratio > 1 ? "fg-risk" : "fg-ok"}>{c.ratio}배</span> 진료비를 쓰고 있어요.</> : <span className="muted">본인 진료비 자료가 없어 동일 연령대 평균으로 계산했습니다.</span>}
          </div>
        </div>
        <div className="box">
          <div className="h2"><Icon name="target" /> 향후 5년 예상 진료비</div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", height: H + 30, marginTop: 8 }}>
            {c.projection.map((p) => (
              <div key={p.year} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div style={{ width: 30, height: H, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                  <div style={{ height: `${(p.added / pMax) * 100}%`, background: "var(--warn-bar)", opacity: 0.8, borderRadius: "4px 4px 0 0" }} title={`질환 추가 ${won(p.added)}`} />
                  <div style={{ height: `${(p.base / pMax) * 100}%`, background: "var(--accent)" }} title={`현재 상태 유지 ${won(p.base)}`} />
                </div>
                <span style={{ fontSize: 11, color: "var(--muted)" }}>{p.year}</span>
              </div>
            ))}
          </div>
          <div className="legend" style={{ marginTop: 6 }}><span style={{ color: "var(--accent)" }}>■</span> 현재 건강상태 유지 시 <span style={{ color: "var(--warn-bar)" }}>■</span> 위험 질환 추가 부담</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 4, textAlign: "center", marginTop: 6 }}>
            <div><div style={{ fontSize: 10.5, color: "var(--muted)" }}>나의 5년 예상</div><b style={{ fontSize: 17, color: "var(--accent)" }}>{won(c.total5y)}</b></div>
            <div><div style={{ fontSize: 10.5, color: "var(--muted)" }}>동일 연령 평균</div><b style={{ fontSize: 17 }}>{won(c.sameAge5y)}</b></div>
            <div><div style={{ fontSize: 10.5, color: "var(--muted)" }}>본인부담 추정</div><b className="fg-risk" style={{ fontSize: 17 }}>{won(c.selfPay5y)}</b></div>
          </div>
          {c.gap5y > 0 && <div style={{ marginTop: 6, background: "var(--risk-bg)", borderRadius: 8, padding: "6px 10px", fontSize: 12 }}>평균보다 5년간 <b className="fg-risk">{won(c.gap5y)}</b> 더 쓸 것으로 예상됩니다.</div>}
        </div>
      </div>

      <div className="r-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="box" style={{ background: "#faf8fd" }}>
          <div className="h2"><Icon name="shield" /> 이미 있는 질환 <span className="note">진료비 비율에 이미 반영</span></div>
          {c.existing.length ? (
            <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5 }}>
              {c.existing.map((e) => <li key={e}>{{ HTN: "고혈압", DM: "당뇨", DYSLIPIDEMIA: "이상지질혈증" }[e] ?? e}{r.drugs.meds.length > 0 && ` · ${r.drugs.meds.filter((m) => ({ HTN: ["CCB", "ARB", "ACEI", "BB", "THIAZIDE"], DM: ["METFORMIN", "SU", "DPP4", "SGLT2", "INSULIN"], DYSLIPIDEMIA: ["STATIN"] }[e] ?? []).some((i) => m.classIds.includes(i))).map((m) => m.ingredient).join(", ")}`}</li>)}
            </ul>
          ) : <div className="small muted" style={{ marginTop: 6 }}>진단·복약 중인 만성질환이 없습니다.</div>}
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 8 }}>진단·복약 이력이 있으면 일반심사 보험 가입이 제한될 수 있어 간편심사 상품과 함께 비교하세요.</div>
        </div>
        <div className="box" style={{ background: "#fffaf3", borderColor: "#f5dcb6" }}>
          <div className="h2"><Icon name="alert" color="var(--warn-bar)" /> 진료비를 올릴 수 있는 질환 <span className="note">위험도 · 5년 추가 진료비 큰 순</span></div>
          {c.drivers.length ? c.drivers.slice(0, 6).map((x) => (
            <div key={x.code + x.name} style={{ display: "grid", gridTemplateColumns: "1fr 64px 76px", gap: 6, fontSize: 12, padding: "4px 0", borderBottom: "1px dashed #f0e2cc", alignItems: "center" }}>
              <span><b>{x.name}</b><br /><span className="muted" style={{ fontSize: 10.5 }}>근거: {x.reason}</span></span>
              <span className={`chip ${x.level}`} style={{ justifySelf: "end", fontSize: 10 }}>{x.levelLabel.replace("위험도 ", "")}</span>
              <b className="fg-risk" style={{ textAlign: "right" }}>+{won(x.added5y)}</b>
            </div>
          )) : <div className="small muted" style={{ marginTop: 6 }}>위험이 높은 질환이 없습니다.</div>}
        </div>
      </div>
      <div style={{ fontSize: 10.5, color: "var(--muted)" }}>특정 회사 상품 권유가 아니며 보장 내용은 보험 전문가 상담 후 결정하세요. 근거: 국민건강보험공단 건강검진·진료 통계, 국내외 질환 발병 예측 메타분석 — 알파에이지 연구소</div>
    </Page>
  );
}
