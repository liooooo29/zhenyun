import type { Metadata } from "next";
import "./globals.css";
import "../styles/themes.css";

export const metadata: Metadata = {
  title: "斟韵 · VerseSip",
  description: "本地优先的 AI 诗词辅助创作平台——斟酌之间，诗意自成",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}