import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { AppHeader } from "@/components/app/AppHeader";
import { OnboardingForm } from "@/components/app/OnboardingForm";

export default async function Onboarding() {
  const u = await currentUser();
  if (!u) redirect("/");
  if (u.onboardedAt) redirect("/dashboard");
  return (
    <>
      <AppHeader name={u.name} />
      <main className="container narrow">
        <h1 className="title">기본 정보 입력</h1>
        <p className="lead" style={{ marginBottom: 18 }}>결과 분석에 꼭 필요한 정보만 받습니다.</p>
        <OnboardingForm initial={{ name: u.name ?? "", email: u.email ?? "", emailVerified: !!u.emailVerified, phone: u.phone ?? "", gender: u.gender ?? "", birthDate: u.birthDate?.toISOString().slice(0, 10) ?? "" }} />
      </main>
    </>
  );
}
