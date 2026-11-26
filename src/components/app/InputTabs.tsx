import Link from "next/link";
export function InputTabs({ current }: { current: "nhis" | "manual" | "photo" }) {
  const tabs = [["nhis", "건강보험공단 연동"], ["manual", "직접 입력"], ["photo", "사진으로 입력"]] as const;
  return (
    <nav className="tabs" aria-label="데이터 입력 방법">
      {tabs.map(([k, t]) => <Link key={k} href={`/input/${k}`} aria-current={current === k ? "page" : undefined}>{t}</Link>)}
    </nav>
  );
}
