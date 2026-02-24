import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "アーティスト経理管理",
  description: "アーティスト・マネジメント向け経理・予実管理アプリ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="bg-gray-50 text-gray-900 antialiased">{children}</body>
    </html>
  );
}
