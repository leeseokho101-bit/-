import { redirect } from "next/navigation";
import { currentUser } from "@/auth";

/** 로그인 + 가입정보 입력까지 마친 사용자만 */
export async function requireOnboardedUser() {
  const u = await currentUser();
  if (!u) redirect("/");
  if (!u.onboardedAt) redirect("/onboarding");
  return u;
}
