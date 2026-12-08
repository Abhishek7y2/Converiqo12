import React from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/styles/design-tokens.css";
import "./globals.css";
import ClientLayout from "@/providers/ClientLayout";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ORBIT Enterprise CRM — Sales, Leads & Operations",
  description: "Enterprise Lead Management, Pipeline Execution, Field Operations & Omnichannel CRM",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} h-full overflow-hidden`} suppressHydrationWarning>
      <body className="bg-[var(--ui-bg,#F3F3F3)] dark:bg-[var(--ui-bg,#08111F)] text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] h-screen max-h-screen w-screen overflow-hidden font-sans antialiased m-0 p-0">
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
