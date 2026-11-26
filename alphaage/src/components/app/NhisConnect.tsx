"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const METHODS = [["KAKAO", "카카오톡"], ["NAVER", "네이버"], ["PASS", "PASS"], ["TOSS", "토스"]] as const;

export function NhisConnect({ provider }: { provider: string }) {
  const router = useRouter();
  const [method, setMethod] = useState<(typeof METHODS)[number][0]>("KAKAO");
  const [link, setLink] = useState<{ linkId: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "err" | "ok"; text: string } | null>(null);

  const call = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error ?? "요청에 실패했습니다.");
    return j;
  };

  return (
    <div className="card stack">
      {provider === "MOCK" && <div className="alert info">지금은 <b>시연 모드</b>입니다. 공단 연동 계약 전까지 예시 데이터로 동작합니다.</div>}
      <div className="field">
        <span className="label" id="m-l">간편인증 방법</span>
        <div className="seg" role="radiogroup" aria-labelledby="m-l" style={{ flexWrap: "wrap" }}>
          {METHODS.map(([k, t]) => <label key={k}><input type="radio" name="m" checked={method === k} onChange={() => setMethod(k)} /><span>{t}</span></label>)}
        </div>
      </div>
      <p className="small muted" style={{ margin: 0 }}>가입 때 입력한 이름·생년월일·휴대폰 번호로 인증 요청을 보냅니다. 건강검진 결과·문진, 투약(복용약물) 내역, 진료비 내역을 가져옵니다.</p>
      {!link ? (
        <button className="btn block" disabled={busy} onClick={async () => {
          setBusy(true); setMsg(null);
          try { setLink(await call("/api/nhis/request", { authMethod: method })); } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); } finally { setBusy(false); }
        }}>{busy ? "요청 중…" : "인증 요청 보내기"}</button>
      ) : (
        <>
          <div className="alert info" role="status">{link.message}</div>
          <button className="btn block" disabled={busy} onClick={async () => {
            setBusy(true); setMsg(null);
            try {
              const r = await call("/api/nhis/confirm", { linkId: link.linkId });
              setMsg({ kind: "ok", text: `가져왔습니다: 검진 ${r.checkups}건 · 복용약 ${r.medications}개 · 진료비 ${r.costs}년치` });
              const rep = await call("/api/reports", {});
              router.push(`/report/${rep.id}`);
            } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); setLink(null); } finally { setBusy(false); }
          }}>{busy ? "가져오는 중…" : "인증 완료 — 데이터 가져오기"}</button>
        </>
      )}
      {msg && <div className={`alert ${msg.kind}`} role="status">{msg.text}</div>}
    </div>
  );
}
