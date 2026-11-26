import Link from "next/link";
import { AppHeader } from "@/components/app/AppHeader";
import { AnalyzeButton } from "@/components/app/AnalyzeButton";
import { Icon } from "@/components/report/ui";
import { prisma } from "@/lib/server/db";
import { requireOnboardedUser } from "@/lib/server/guard";
import type { ReportResult } from "@/lib/engine";

const SRC: Record<string, string> = { NHIS_API: "공단 연동", MANUAL: "직접 입력", OCR: "사진 입력" };

export default async function Dashboard() {
  const u = await requireOnboardedUser();
  const [checkup, meds, costs, reports] = await Promise.all([
    prisma.checkup.findFirst({ where: { userId: u.id }, orderBy: { examDate: "desc" } }),
    prisma.medication.count({ where: { userId: u.id, active: true } }),
    prisma.medicalCost.count({ where: { userId: u.id } }),
    prisma.report.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return (
    <>
      <AppHeader name={u.name} />
      <main className="container stack" style={{ gap: 22 }}>
        <div>
          <h1 className="title">{u.name}님, 안녕하세요</h1>
          <p className="lead">데이터를 연결하고 분석을 실행하면 8쪽 결과지가 만들어집니다.</p>
        </div>
        <section className="grid-3" aria-label="입력 데이터 현황">
          <div className="card"><div className="small muted">최근 검진</div><b style={{ fontSize: 20 }}>{checkup ? checkup.examDate.toISOString().slice(0, 10) : "없음"}</b><div className="small muted">{checkup ? SRC[checkup.source] : "검진 데이터를 입력해 주세요"}</div></div>
          <div className="card"><div className="small muted">복용 중인 약</div><b style={{ fontSize: 20 }}>{meds}개</b></div>
          <div className="card"><div className="small muted">진료비 기록</div><b style={{ fontSize: 20 }}>{costs}년치</b></div>
        </section>
        <section className="card stack">
          <h2 style={{ margin: 0, fontSize: 18 }}>데이터 입력</h2>
          <div className="grid-3">
            <Link className="btn ghost" href="/input/nhis"><Icon name="shield" /> 건강보험공단 연동</Link>
            <Link className="btn ghost" href="/input/manual"><Icon name="check" /> 직접 입력</Link>
            <Link className="btn ghost" href="/input/photo"><Icon name="scope" /> 사진으로 입력</Link>
          </div>
          <AnalyzeButton disabled={!checkup} />
        </section>
        <section className="card stack">
          <h2 style={{ margin: 0, fontSize: 18 }}>내 결과지</h2>
          {reports.length === 0 ? <p className="muted" style={{ margin: 0 }}>아직 결과지가 없습니다.</p> : (
            <table className="simple">
              <thead><tr><th>분석일</th><th>생체나이</th><th>가장 먼저 챙길 것</th><th /></tr></thead>
              <tbody>
                {reports.map((r) => {
                  const d = JSON.parse(r.result) as ReportResult;
                  return (
                    <tr key={r.id}>
                      <td>{r.createdAt.toISOString().slice(0, 10)}</td>
                      <td><b>{d.bio.bioAge}세</b> <span className={`chip ${d.bio.level}`}>{d.bio.delta > 0 ? "+" : ""}{d.bio.delta}</span></td>
                      <td className="small">{d.priorities.top.map((t) => t.title).join(", ")}</td>
                      <td><Link href={`/report/${r.id}`}>보기</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
