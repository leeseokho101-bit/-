import Link from "next/link";
import { AppHeader } from "@/components/app/AppHeader";
import { InputTabs } from "@/components/app/InputTabs";
import { NhisConnect } from "@/components/app/NhisConnect";
import { requireOnboardedUser } from "@/lib/server/guard";
import { nhisProvider } from "@/lib/server/nhis";

export default async function NhisPage() {
  const u = await requireOnboardedUser();
  return (
    <>
      <AppHeader name={u.name} />
      <main className="container" style={{ maxWidth: 900 }}>
        <h1 className="title">데이터 입력</h1>
        <InputTabs current="nhis" />
        <p className="lead" style={{ marginBottom: 16 }}>국민건강보험공단의 검진·문진·복용약물·진료비를 본인 인증으로 한 번에 가져옵니다.</p>
        <NhisConnect provider={nhisProvider().name} />
        <p className="small muted">연동이 어려우면 <Link href="/input/manual">직접 입력</Link>하거나 <Link href="/input/photo">사진으로 입력</Link>하세요.</p>
      </main>
    </>
  );
}
