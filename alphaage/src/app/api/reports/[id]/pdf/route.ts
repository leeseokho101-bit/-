// 결과지 PDF 다운로드
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { renderReportPdf } from "@/lib/server/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  const r = await prisma.report.findFirst({ where: { id, userId }, include: { user: true } });
  if (!r) throw new HttpError(404, "결과지를 찾을 수 없습니다.");
  const pdf = await renderReportPdf(id);
  const name = encodeURIComponent(`알파에이지_결과지_${r.user.name ?? ""}_${r.createdAt.toISOString().slice(0, 10)}.pdf`);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename*=UTF-8''${name}` },
  });
});
