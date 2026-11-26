/**
 * 메일 발송 (가입 인증 코드, 결과지 PDF).
 * SMTP_HOST 가 없으면 실제로 보내지 않고 .mail-outbox/ 에 .eml 로 저장합니다(개발용).
 */
import nodemailer from "nodemailer";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

function transport() {
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" });
}

export async function sendMail(opts: { to: string; subject: string; text: string; html?: string; attachments?: { filename: string; content: Buffer; contentType?: string }[] }) {
  const info = await transport().sendMail({ from: process.env.MAIL_FROM ?? "알파에이지 <no-reply@alphaage.local>", ...opts });
  if (!process.env.SMTP_HOST) {
    const dir = path.join(process.cwd(), ".mail-outbox");
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${Date.now()}-${opts.to.replace(/[^\w.@-]/g, "_")}.eml`);
    writeFileSync(file, (info as unknown as { message: Buffer }).message);
    return { delivered: false, savedTo: file };
  }
  return { delivered: true, messageId: info.messageId };
}
