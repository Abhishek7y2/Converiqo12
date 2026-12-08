import React, { Suspense } from "react";
import type { Metadata } from "next";
import EnterpriseLoginPage from "@/components/auth/EnterpriseLoginPage";

export const metadata: Metadata = {
  title: "Sign In — ORBIT Enterprise Platform",
  description: "Enterprise CRM, WhatsApp Business & AI Workspace Login",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#050816] text-white">
          <div className="flex flex-col items-center gap-3">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            <p className="text-xs font-medium text-slate-400">Loading ORBIT Enterprise...</p>
          </div>
        </div>
      }
    >
      <EnterpriseLoginPage />
    </Suspense>
  );
}
