import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "알파에이지 — 초개인화 건강분석",
  description: "건강검진·문진·복용약으로 생체나이, 질환·암 위험, 약·영양, 체형·식단, 진료비를 분석합니다.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#7A22D6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
