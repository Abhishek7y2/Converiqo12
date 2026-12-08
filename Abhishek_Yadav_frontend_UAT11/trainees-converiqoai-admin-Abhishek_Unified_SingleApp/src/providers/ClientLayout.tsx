"use client";

import React from "react";
import AppProviders from "./AppProviders";
import DemoAuthGuard from "@/components/auth/DemoAuthGuard";

export function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders>
      <DemoAuthGuard>
        <div className="min-h-screen h-full w-screen overflow-x-hidden overflow-y-auto m-0 p-0">
          {children}
        </div>
      </DemoAuthGuard>
    </AppProviders>
  );
}

export default ClientLayout;
