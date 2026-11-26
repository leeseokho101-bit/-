"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AnalyzeButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <button className="btn block" disabled={disabled || busy} onClick={async () => {
        setBusy(true); setErr(null);
        const res = await fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) { setErr(j.error ?? "분석에 실패했습니다."); setBusy(false); return; }
        router.push(`/report/${j.id}`);
      }}>{busy ? "분석 중…" : "분석하고 결과지 만들기"}</button>
      {disabled && <span className="small muted">검진 데이터를 먼저 입력해 주세요.</span>}
      {err && <div className="alert err" role="alert">{err}</div>}
    </div>
  );
}
