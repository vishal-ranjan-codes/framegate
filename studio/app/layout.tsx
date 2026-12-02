import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FrameGate Studio — Multi-Brand AI Video Harness",
  description:
    "Deterministic multi-brand, multi-project AI video generation & editing harness companion studio.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070a11] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
