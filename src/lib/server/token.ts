/** 서버 내부(PDF 렌더러)가 결과지 인쇄 페이지를 열 때 쓰는 짧은 서명 토큰 */
import { createHmac, timingSafeEqual } from "node:crypto";

const secret = () => process.env.AUTH_SECRET ?? "dev-secret";

export function signReportToken(reportId: string, ttlSec = 120) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const sig = createHmac("sha256", secret()).update(`${reportId}.${exp}`).digest("base64url");
  return `${exp}.${sig}`;
}

export function verifyReportToken(reportId: string, token: string | undefined | null) {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const want = createHmac("sha256", secret()).update(`${reportId}.${exp}`).digest("base64url");
  return want.length === sig.length && timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}
