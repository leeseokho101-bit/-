// PDF 렌더러 전용 인쇄 페이지 (서명 토큰 또는 본인 로그인 필요)
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { FitPages } from "@/components/report/FitPages";
import { Report } from "@/components/report/Report";
import { prisma } from "@/lib/server/db";
import { getReport } from "@/lib/server/report";
import { verifyReportToken } from "@/lib/server/token";

export default async function PrintPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ token?: string }> }) {
  const { id } = await params;
  const { token } = await searchParams;
  let userId: string | undefined;
  if (!verifyReportToken(id, token)) {
    const s = await auth();
    if (!s?.user?.id) notFound();
    userId = s.user.id;
  }
  const r = await getReport(prisma, id, userId);
  if (!r) notFound();
  return (
    <div className="print-body">
      <style>{`body{background:#fff}`}</style>
      <Report r={r.data} />
      <FitPages />
    </div>
  );
}
