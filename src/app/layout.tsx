import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Twiggy Genie — AI Food Commerce",
  description:
    "AI-powered food discovery, safety-checked ordering, and live simulated delivery tracking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#fffaf4] text-gray-900 font-sans">
        {children}
      </body>
    </html>
  );
}
