"use client";
import { useState } from "react";
import { InputForm, type Prefill } from "./InputForm";

export function PhotoInput({ sex }: { sex: "M" | "F" }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);

  if (prefill) {
    return (
      <div className="stack">
        <div className="alert info">사진에서 읽은 값을 채웠습니다. <b>틀린 값이 없는지 확인</b>한 뒤 저장하세요.</div>
        <InputForm sex={sex} source="OCR" initial={prefill} />
      </div>
    );
  }
  return (
    <form className="card stack" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null);
      const fd = new FormData(e.currentTarget);
      const res = await fetch("/api/ocr", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      setBusy(false);
      if (!res.ok) { setErr(j.error ?? "판독에 실패했습니다."); return; }
      const r = j.result;
      const clean = Object.fromEntries(Object.entries(r.checkup).filter(([, v]) => v != null));
      setPrefill({
        checkup: { examDate: r.examDate ?? new Date().toISOString().slice(0, 10), ...clean },
        medications: r.medications.map((m: { name: string; durationDays: number | null; candidates: { code: string; name: string }[] }) => ({
          name: m.name, productCode: m.candidates.length === 1 ? m.candidates[0].code : null, candidates: m.candidates,
          durationMonths: m.durationDays ? Math.max(1, Math.round(m.durationDays / 30)) : null,
        })),
        unreadable: r.unreadable,
      });
    }}>
      <div className="field">
        <label htmlFor="file">검진 결과지 · 약 봉투 · 처방전 사진</label>
        <input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" capture="environment" multiple required
          onChange={(e) => setPreviews([...(e.target.files ?? [])].filter((f) => f.type.startsWith("image/")).map((f) => URL.createObjectURL(f)))} style={{ paddingTop: 10 }} />
        <span className="hint">여러 장을 한 번에 올릴 수 있어요. 글자가 잘 보이도록 밝은 곳에서 정면으로 찍어 주세요. (장당 10MB 이하)</span>
      </div>
      {previews.length > 0 && <div className="row">{previews.map((p) => <img key={p} src={p} alt="올린 사진 미리보기" style={{ width: 120, height: 160, objectFit: "cover", borderRadius: 10, border: "1px solid var(--line)" }} />)}</div>}
      {err && <div className="alert err" role="alert">{err}</div>}
      <button className="btn block" disabled={busy}>{busy ? "사진을 읽는 중… (최대 1분)" : "사진 읽기"}</button>
    </form>
  );
}
