import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-kr",
  display: "swap",
});

export const metadata: Metadata = {
  title: "사규통합 도우미 | 공공기관 사규 검색·신구대조표·개정절차 원스톱 플랫폼",
  description:
    "사규 개정 초보자도 별도 매뉴얼 없이 사규 검색, 타기관 비교, 신구대조표 자동 작성, 부패영향평가·이사회 상정 여부 확인까지 한 번에 처리하는 공공기관 사규 업무 도우미",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={notoSansKr.variable}>
      <body className="font-sans bg-[#F8FAFC] text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
