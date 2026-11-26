/**
 * 회원가입·로그인: 카카오톡 · 네이버 · 구글 간편가입 (Auth.js)
 * 처음 로그인하면 계정이 자동 생성되고, /onboarding 에서 이름·성별·전화번호·이메일 인증을 받습니다.
 */
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Kakao from "next-auth/providers/kakao";
import Naver from "next-auth/providers/naver";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/server/db";

const demoEnabled = process.env.ALLOW_DEMO_LOGIN === "true";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/" },
  providers: [
    Kakao({ allowDangerousEmailAccountLinking: false }),
    Naver,
    Google,
    // 개발·시연용: ALLOW_DEMO_LOGIN=true 일 때만 켜지는 데모 계정 (결과지 예시 인물)
    ...(demoEnabled
      ? [Credentials({
          id: "demo",
          name: "데모 계정",
          credentials: {},
          async authorize() {
            const u = await prisma.user.findUnique({ where: { email: "demo@alphaage.local" } });
            return u ? { id: u.id, name: u.name, email: u.email } : null;
          },
        })]
      : []),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.uid = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
});

export const providerFlags = {
  kakao: !!process.env.AUTH_KAKAO_ID,
  naver: !!process.env.AUTH_NAVER_ID,
  google: !!process.env.AUTH_GOOGLE_ID,
  demo: demoEnabled,
};

/** 로그인한 사용자 (없으면 null) */
export async function currentUser() {
  const s = await auth();
  if (!s?.user?.id) return null;
  return prisma.user.findUnique({ where: { id: s.user.id } });
}
