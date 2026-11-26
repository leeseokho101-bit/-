import { AppHeader } from "@/components/app/AppHeader";
import { InputTabs } from "@/components/app/InputTabs";
import { PhotoInput } from "@/components/app/PhotoInput";
import { requireOnboardedUser } from "@/lib/server/guard";

export default async function PhotoPage() {
  const u = await requireOnboardedUser();
  return (
    <>
      <AppHeader name={u.name} />
      <main className="container" style={{ maxWidth: 900 }}>
        <h1 className="title">데이터 입력</h1>
        <InputTabs current="photo" />
        <p className="lead" style={{ marginBottom: 16 }}>검진 결과지나 약 봉투를 찍어 올리면 수치와 약 이름을 읽어 채워 드립니다.</p>
        <PhotoInput sex={u.gender as "M" | "F"} />
      </main>
    </>
  );
}
