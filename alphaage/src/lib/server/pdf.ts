/** 결과지 PDF: 헤드리스 크로미움으로 인쇄용 페이지(/report/[id]/print)를 A4 로 출력 */
import { chromium } from "playwright-core";
import { signReportToken } from "./token";

export async function renderReportPdf(reportId: string): Promise<Buffer> {
  const base = process.env.APP_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.goto(`${base}/report/${reportId}/print?token=${encodeURIComponent(signReportToken(reportId))}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForSelector("body[data-fitted]", { timeout: 15000 });
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
