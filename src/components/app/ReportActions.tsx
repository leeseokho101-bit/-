"use client";
import { useState } from "react";
import { Icon } from "@/components/report/ui";

export function ReportActions({ id, email }: { id: string; email: string | null }) {
  const [busy, setBusy] = useState<"pdf" | "mail" | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  return (
    <div className="report-toolbar" role="toolbar" aria-label="결과지 출력">
      {msg && <div className={`alert ${msg.kind}`} role="status" style={{ marginRight: "auto" }}>{msg.text}</div>}
      <button className="btn" disabled={!!busy} onClick={async () => {
        setBusy("pdf"); setMsg(null);
        try {
          const res = await fetch(`/api/reports/${id}/pdf`);
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "PDF 생성에 실패했습니다.");
          const blob = await res.blob();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `알파에이지_결과지_${new Date().toISOString().slice(0, 10)}.pdf`;
          a.click();
          URL.revokeObjectURL(a.href);
        } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); } finally { setBusy(null); }
      }}><Icon name="arrow" /> {busy === "pdf" ? "PDF 만드는 중…" : "결과지 PDF 다운로드"}</button>
      <button className="btn ghost" disabled={!!busy || !email} title={email ? undefined : "이메일 인증이 필요합니다"} onClick={async () => {
        setBusy("mail"); setMsg(null);
        try {
          const res = await fetch(`/api/reports/${id}/email`, { method: "POST" });
          const j = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(j.error ?? "발송에 실패했습니다.");
          setMsg({ kind: "ok", text: j.delivered ? `${j.to} 로 보냈습니다.` : `메일 서버가 설정되지 않아 발송 대신 저장했습니다 (${j.to}).` });
        } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); } finally { setBusy(null); }
      }}><Icon name="calendar" /> {busy === "mail" ? "보내는 중…" : `내 이메일로 받기${email ? ` (${email})` : ""}`}</button>
      <a className="btn ghost" href={`/report/${id}/print`} target="_blank" rel="noopener">인쇄용 보기</a>
    </div>
  );
}
