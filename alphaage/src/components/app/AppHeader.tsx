import Link from "next/link";
import { signOut } from "@/auth";
import { Brand } from "@/components/report/ui";

export function AppHeader({ name }: { name?: string | null }) {
  return (
    <header className="app-header">
      <div className="inner">
        <Link href="/dashboard" aria-label="알파에이지 홈" style={{ textDecoration: "none" }}><Brand small /></Link>
        <nav className="app-nav" aria-label="주 메뉴">
          <Link href="/dashboard">내 결과</Link>
          <Link href="/input/nhis">데이터 입력</Link>
          {name && (
            <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
              <button className="btn ghost" style={{ minHeight: 44 }} type="submit">로그아웃</button>
            </form>
          )}
        </nav>
      </div>
    </header>
  );
}
