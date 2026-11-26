import type { ReactNode } from "react";
import type { ReportResult } from "@/lib/engine";
import { RISK_YEARS } from "@/lib/engine/bioAge";

export type L = "ok" | "mid" | "warn" | "risk";

/** 알파에이지 심볼 (뇌 곡선 + 맥박) */
export function Symbol({ size = 52, white = false }: { size?: number; white?: boolean }) {
  const id = white ? "gW" : "gHead";
  return (
    <svg viewBox="0 0 120 100" width={size} height={size * 0.83} role="img" aria-label="알파에이지 심볼" style={{ display: "block", flex: "none" }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7A22D6" /><stop offset="1" stopColor="#A65CF2" /></linearGradient></defs>
      <path d="M78 18 C 70 50, 58 80, 36 80 C 18 80, 10 66, 10 52 C 10 34, 22 22, 38 22 C 56 22, 64 44, 70 62 L 76 62 L 81 46 L 87 76 L 92 62 L 112 62" fill="none" stroke={white ? "#fff" : `url(#${id})`} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Brand({ small = false }: { small?: boolean }) {
  return (
    <span className="brand">
      <Symbol size={small ? 40 : 52} />
      <span><span className="sub">초개인화 건강분석</span><span className="main" style={small ? { fontSize: 22 } : undefined}>알파에이지</span></span>
    </span>
  );
}

const P: Record<string, ReactNode> = {
  smoke: <><path d="M3 15h13v3H3z" /><path d="M18 15h3v3h-3zM18 11c0-2 2-2 2-4M15 11c0-2 2-2 2-4" /></>,
  glass: <><path d="M7 3h10l-1 8a4 4 0 0 1-8 0z" /><path d="M12 15v5M8 21h8" /></>,
  walk: <><circle cx="13" cy="4" r="2" /><path d="M10 21l2-6 3 3v3M9 12l3-4 3 3 3 1M12 8l-2 5" /></>,
  scale: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 10a3 3 0 0 1 6 0M12 10l1.5-1.5" /></>,
  drop: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  fire: <path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4-3 7a6 6 0 0 0 6 6z" />,
  meat: <><path d="M14 4a6 6 0 0 1 6 6c0 4-5 7-9 7l-4 4-2-2 4-4c0-4 1-11 5-11z" /><circle cx="14" cy="10" r="1.5" /></>,
  salt: <><path d="M8 9h8l-1 12H9z" /><path d="M9 9l1-5h4l1 5M11 6h0M13 6h0" /></>,
  bowl: <><path d="M3 11h18a9 9 0 0 1-18 0z" /><path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4" /></>,
  stomach: <path d="M9 3v4c0 2-3 3-3 7a6 6 0 0 0 10 4c2-2 3-5 2-8-1-2-4-2-4 1 0 2-2 2-2 0V3" />,
  colon: <path d="M6 20V8a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2h-3M9 9v7M15 9v4" />,
  lung: <><path d="M12 4v8M12 12c-2 0-3-3-5-3-2 0-3 3-3 7s1 4 3 4 5-1 5-4zM12 12c2 0 3-3 5-3 2 0 3 3 3 7s-1 4-3 4-5-1-5-4z" /></>,
  liver: <path d="M3 9c0-3 4-4 9-4s9 1 9 3c0 4-6 10-11 10-4 0-7-4-7-9z" />,
  pancreas: <path d="M3 14c3 0 4-4 8-4h6c2 0 4 1 4 3s-2 3-4 3h-5c-3 0-4 2-7 2a2 2 0 0 1-2-4z" />,
  esophagus: <path d="M10 3v8c0 3-3 4-3 7a3 3 0 0 0 6 0c0-2 2-3 2-6V3" />,
  breast: <><circle cx="8" cy="13" r="5" /><circle cx="16" cy="13" r="5" /></>,
  kidney: <path d="M9 4c-4 0-5 4-5 8s1 8 5 8c2 0 3-2 3-4 0-1-2-2-2-4s2-3 2-4c0-2-1-4-3-4zM15 4c4 0 5 4 5 8s-1 8-5 8" />,
  brain: <path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1" />,
  pill: <><rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M10 8l5 7" /></>,
  scope: <><circle cx="10" cy="10" r="6" /><path d="M15 15l5 5" /></>,
  leaf: <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7" />,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></>,
  alert: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h0" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  won: <><path d="M4 7l3 10 3-8 2 0 3 8 3-10M3 11h18M3 14h18" /></>,
  body: <><circle cx="12" cy="4" r="2" /><path d="M12 7v7M8 9h8M10 21l2-7 2 7" /></>,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  dot: <circle cx="12" cy="12" r="4" />,
  uterus: <path d="M5 6c2 0 3 2 4 2h6c1 0 2-2 4-2M9 8v5a3 3 0 0 0 6 0V8M12 16v4" />,
};

export function Icon({ name, size = 20, color = "currentColor", label }: { name: string; size?: number; color?: string; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} style={{ flex: "none" }}>
      {P[name] ?? P.dot}
    </svg>
  );
}

const fmtDate = (s: string) => s.replace(/-/g, ".");

export function Page({ r, n, total, icon, title, lead, children, foot }: { r: ReportResult; n: number; total: number; icon: string; title: string; lead?: ReactNode; children: ReactNode; foot?: ReactNode }) {
  return (
    <section className="page" aria-labelledby={`p${n}`}>
      <header className="pg-head">
        <Brand />
        <div className="who"><b>{r.person.name}</b> · {r.person.sex === "M" ? "남" : "여"} · {r.person.age}세 ({fmtDate(r.person.birthDate)})<br />검진일 {fmtDate(r.person.examDate)}</div>
      </header>
      <div className="pg-body">
        <div className="pg-title"><span className="ic"><Icon name={icon} /></span><h1 id={`p${n}`}>{title}</h1></div>
        {lead && <p className="pg-lead">{lead}</p>}
        {children}
      </div>
      <footer className="pg-foot">
        <span>{foot ?? "본 결과지는 의학 통계 기반 예측이며 진단이 아닙니다. 자세한 사항은 의사와 상담하세요."}</span>
        <span>{n} / {total}</span>
      </footer>
    </section>
  );
}

/** 근거 문헌 번호 표시 — 결과지 끝 '근거 문헌' 목록의 번호 */
export function Cite({ ids, refIndex }: { ids: string[]; refIndex: Record<string, number> }) {
  const nums = [...new Set(ids.map((i) => refIndex[i]).filter(Boolean))].sort((a, b) => a - b);
  if (!nums.length) return null;
  return <sup className="cite">[{nums.join(",")}]</sup>;
}

export const LEVEL_TEXT: Record<L, string> = { ok: "좋음", mid: "보통", warn: "주의", risk: "위험" };

export function Legend() {
  return (
    <div className="legend">
      <span>위험도 범례</span>
      <span className="chip ok">좋음 (−)</span><span className="chip mid">보통 (0세)</span>
      <span className="chip warn">주의 (+{RISK_YEARS}세 미만)</span><span className="chip risk">위험 (+{RISK_YEARS}세 이상)</span>
      <span>· 같은 성별·나이 평균 대비</span>
    </div>
  );
}

export const signed = (v: number, unit = "세") => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}${unit}`;
export const won = (v: number) => `${Math.round(v / 10000).toLocaleString()}만원`;
