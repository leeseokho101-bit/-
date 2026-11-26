// 결과지 PDF 를 본인 이메일(인증된 주소)로 발송
import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { handle, HttpError, requireUserId } from "@/lib/server/http";
import { sendMail } from "@/lib/server/mail";
import { renderReportPdf } from "@/lib/server/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  const r = await prisma.report.findFirst({ where: { id, userId }, include: { user: true } });
  if (!r) throw new HttpError(404, "결과지를 찾을 수 없습니다.");
  if (!r.user.email || !r.user.emailVerified) throw new HttpError(400, "인증된 이메일이 없습니다. 회원 정보에서 이메일을 인증해 주세요.");
  const pdf = await renderReportPdf(id);
  const date = r.createdAt.toISOString().slice(0, 10);
  const out = await sendMail({
    to: r.user.email,
    subject: `[알파에이지] ${r.user.name ?? ""}님의 건강분석 결과지 (${date})`,
    text: `${r.user.name ?? ""}님, 요청하신 알파에이지 결과지를 첨부해 드립니다.\n\n본 결과지는 의학 통계 기반 예측이며 진단이 아닙니다.`,
    attachments: [{ filename: `알파에이지_결과지_${date}.pdf`, content: pdf, contentType: "application/pdf" }],
  });
  return NextResponse.json({ ok: true, to: r.user.email, delivered: out.delivered });
});
