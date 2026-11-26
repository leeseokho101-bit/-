import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app/AppHeader";
import { ReportActions } from "@/components/app/ReportActions";
import { Report } from "@/components/report/Report";
import { prisma } from "@/lib/server/db";
import { requireOnboardedUser } from "@/lib/server/guard";
import { getReport } from "@/lib/server/report";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireOnboardedUser();
  const { id } = await params;
  const r = await getReport(prisma, id, u.id);
  if (!r) notFound();
  return (
    <>
      <AppHeader name={u.name} />
      <main className="container" style={{ paddingTop: 0 }}>
        <ReportActions id={id} email={u.emailVerified ? u.email : null} />
        <Report r={r.data} />
      </main>
    </>
  );
}
