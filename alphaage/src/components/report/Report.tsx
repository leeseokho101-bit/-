import type { ReportResult } from "@/lib/engine";
import { Page1Summary } from "./Page1Summary";
import { Page2Bio } from "./Page2Bio";
import { Page3Disease } from "./Page3Disease";
import { Page4Cancer } from "./Page4Cancer";
import { Page5Focus } from "./Page5Focus";
import { Page6Drugs } from "./Page6Drugs";
import { Page7Diet } from "./Page7Diet";
import { Page8Cost } from "./Page8Cost";
import { Icon, Page } from "./ui";

const DOMAIN_ORDER: Record<string, number> = { BIO: 1, CANCER: 2, DRUG: 3, DIET: 4 };

/** 결과지 8쪽 + 부록(근거 문헌). 웹·인쇄·PDF 가 같은 컴포넌트를 씁니다. */
export function Report({ r }: { r: ReportResult }) {
  const refs = [...r.citations].sort((a, b) => (DOMAIN_ORDER[a.id.split("-")[0]] ?? 9) - (DOMAIN_ORDER[b.id.split("-")[0]] ?? 9) || a.id.localeCompare(b.id, undefined, { numeric: true }));
  const refIndex = Object.fromEntries(refs.map((c, i) => [c.id, i + 1]));
  const total = 9;
  const p = { r, refIndex, total };
  return (
    <div className="report">
      <Page1Summary {...p} />
      <Page2Bio {...p} />
      <Page3Disease {...p} />
      <Page4Cancer {...p} />
      <Page5Focus {...p} />
      <Page6Drugs {...p} />
      <Page7Diet {...p} />
      <Page8Cost {...p} />
      <Page r={r} n={9} total={total} icon="search" title="부록 · 근거 문헌" lead="결과지의 [번호]는 아래 문헌을 가리킵니다. 생체나이·질환 위험은 한국인 코호트와 메타분석, 약물·영양은 무작위배정시험·허가사항·규제기관 경고를 우선했습니다.">
        <ol className="refs two">
          {refs.map((c, i) => (
            <li key={c.id}><b>[{i + 1}]</b> {c.text}{!c.checked && <span style={{ color: "#8a6a00" }}> (서지 확인 중)</span>}{c.url && <> — <a href={c.url}>{c.url.replace(/^https?:\/\//, "").split("/")[0]}</a></>}</li>
          ))}
        </ol>
        {r.provisionalNotes.length > 0 && (
          <div className="provisional">
            <b><Icon name="alert" size={12} /> 기준값 안내</b>
            <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>{r.provisionalNotes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        )}
      </Page>
    </div>
  );
}
