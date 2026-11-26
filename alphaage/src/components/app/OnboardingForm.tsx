"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "요청에 실패했습니다.");
  return json;
}

export function OnboardingForm({ initial }: { initial: { name: string; email: string; emailVerified: boolean; phone: string; gender: string; birthDate: string } }) {
  const router = useRouter();
  const [email, setEmail] = useState(initial.email);
  const [verified, setVerified] = useState(initial.emailVerified);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ kind: "err" | "info" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = (fn: () => Promise<void>) => async () => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); } finally { setBusy(false); }
  };

  return (
    <form className="card stack" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      run(async () => {
        await post("/api/onboarding", { name: f.get("name"), gender: f.get("gender"), birthDate: f.get("birthDate"), phone: f.get("phone") });
        router.push("/input/nhis");
      })();
    }}>
      <fieldset className="stack">
        <legend>이메일 인증</legend>
        <div className="field">
          <label htmlFor="email">이메일</label>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input id="email" type="email" autoComplete="email" required value={email} disabled={verified} onChange={(e) => { setEmail(e.target.value); setSent(false); }} style={{ flex: 1 }} />
            {!verified && <button type="button" className="btn ghost" disabled={busy || !email} onClick={run(async () => {
              const r = await post("/api/email/send-code", { email });
              setSent(true);
              setMsg({ kind: "info", text: r.devCode ? `인증 코드를 보냈습니다. (개발 모드: ${r.devCode})` : "인증 코드를 보냈습니다. 메일함을 확인해 주세요." });
            })}>{sent ? "다시 받기" : "인증 코드 받기"}</button>}
          </div>
        </div>
        {verified ? <div className="alert ok">이메일 인증이 완료되었습니다.</div> : sent && (
          <div className="field">
            <label htmlFor="code">인증 코드 6자리</label>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input id="code" inputMode="numeric" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ flex: 1 }} />
              <button type="button" className="btn" disabled={busy || code.length !== 6} onClick={run(async () => { await post("/api/email/verify", { email, code }); setVerified(true); setMsg(null); })}>확인</button>
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="stack">
        <legend>기본 정보</legend>
        <div className="field"><label htmlFor="name">이름</label><input id="name" name="name" autoComplete="name" required defaultValue={initial.name} /></div>
        <div className="field"><span className="label" id="g-label">성별</span>
          <div className="seg" role="radiogroup" aria-labelledby="g-label">
            <label><input type="radio" name="gender" value="M" required defaultChecked={initial.gender === "M"} /><span>남성</span></label>
            <label><input type="radio" name="gender" value="F" defaultChecked={initial.gender === "F"} /><span>여성</span></label>
          </div>
        </div>
        <div className="field"><label htmlFor="birthDate">생년월일</label><input id="birthDate" name="birthDate" type="date" required defaultValue={initial.birthDate} max={new Date().toISOString().slice(0, 10)} /></div>
        <div className="field"><label htmlFor="phone">휴대폰 번호</label><input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="010-1234-5678" required defaultValue={initial.phone} /><span className="hint">건강보험공단 간편인증에 사용합니다.</span></div>
      </fieldset>

      {msg && <div className={`alert ${msg.kind}`} role="status">{msg.text}</div>}
      <button className="btn block" type="submit" disabled={busy || !verified}>가입 완료</button>
    </form>
  );
}
