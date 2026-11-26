import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function requireUserId(): Promise<string> {
  const s = await auth();
  if (!s?.user?.id) throw new HttpError(401, "로그인이 필요합니다.");
  return s.user.id;
}

/** 라우트 핸들러 공통 오류 처리 */
export function handle<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A) => {
    try {
      return await fn(...a);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: "입력값을 확인해 주세요.", issues: e.issues }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: e instanceof Error ? e.message : "서버 오류" }, { status: 500 });
    }
  };
}
