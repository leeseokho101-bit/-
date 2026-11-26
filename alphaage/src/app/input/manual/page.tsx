import { AppHeader } from "@/components/app/AppHeader";
import { InputForm } from "@/components/app/InputForm";
import { InputTabs } from "@/components/app/InputTabs";
import { prisma } from "@/lib/server/db";
import { requireOnboardedUser } from "@/lib/server/guard";
import { buildInput } from "@/lib/server/report";

export default async function ManualInput() {
  const u = await requireOnboardedUser();
  const prev = await buildInput(prisma, u.id).then((x) => x.input).catch(() => null);
  return (
    <>
      <AppHeader name={u.name} />
      <main className="container" style={{ maxWidth: 900 }}>
        <h1 className="title">데이터 입력</h1>
        <InputTabs current="manual" />
        <p className="lead" style={{ marginBottom: 16 }}>건강보험공단 검진 결과·문진·복용약·진료비를 직접 입력합니다. 모르는 항목은 비워 두세요.</p>
        <InputForm sex={u.gender as "M" | "F"} initial={prev ? { checkup: prev.checkup, answers: prev.answers, medications: prev.medications, costs: prev.costs } : {}} />
      </main>
    </>
  );
}
