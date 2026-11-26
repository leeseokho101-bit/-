// 시작 화면: 카카오톡 · 네이버 · 구글 간편가입/로그인
import { redirect } from "next/navigation";
import { currentUser, providerFlags, signIn } from "@/auth";
import { Brand, Icon } from "@/components/report/ui";

export default async function Home() {
  const u = await currentUser();
  if (u) redirect(u.onboardedAt ? "/dashboard" : "/onboarding");
  const login = (provider: string) => async () => { "use server"; await signIn(provider, { redirectTo: "/onboarding" }); };
  const none = !providerFlags.kakao && !providerFlags.naver && !providerFlags.google;

  return (
    <main className="container narrow" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
      <div style={{ display: "flex", justifyContent: "center" }}><Brand /></div>
      <div className="card stack" style={{ gap: 18 }}>
        <div>
          <h1 className="title">내 몸 나이, 진짜 몇 살일까요?</h1>
          <p className="lead">건강검진·문진·복용약을 연결하면 생체나이, 질환·암 위험, 약·영양, 체형·식단, 진료비까지 한 번에 분석해 드립니다.</p>
        </div>
        <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 8, fontSize: 14.5 }}>
          {["건강보험공단 검진·투약·진료비 자동 연동", "검진표·약 봉투 사진으로 입력", "8쪽 결과지 PDF 다운로드·이메일 발송"].map((t) => (
            <li key={t} style={{ display: "flex", gap: 8, alignItems: "center" }}><Icon name="check" color="var(--accent)" />{t}</li>
          ))}
        </ul>
        <div className="stack" style={{ gap: 10 }}>
          <form action={login("kakao")}><button className="btn kakao block" type="submit" disabled={!providerFlags.kakao}>카카오톡으로 시작하기</button></form>
          <form action={login("naver")}><button className="btn naver block" type="submit" disabled={!providerFlags.naver}>네이버로 시작하기</button></form>
          <form action={login("google")}><button className="btn google block" type="submit" disabled={!providerFlags.google}>Google로 시작하기</button></form>
          {providerFlags.demo && (
            <form action={async () => { "use server"; await signIn("demo", { redirectTo: "/dashboard" }); }}>
              <button className="btn ghost block" type="submit">데모 계정으로 둘러보기 (예시: 홍길동)</button>
            </form>
          )}
        </div>
        {none && <p className="small muted" style={{ margin: 0 }}>간편가입 키(AUTH_KAKAO_ID 등)가 설정되지 않아 버튼이 비활성화되어 있습니다. .env.example 을 참고하세요.</p>}
        <p className="small muted" style={{ margin: 0 }}>처음이면 자동으로 가입되며, 이메일 인증·전화번호·이름·성별만 추가로 입력합니다.</p>
      </div>
    </main>
  );
}
