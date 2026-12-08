"use client";

import React from "react";
import VoiceHeader from "@/components/voice/layout/VoiceHeader";
import VoiceSidebar from "@/components/voice/layout/VoiceSidebar";
import { SidebarProvider } from "@/context/VoiceSidebarContext";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";

export default function VoiceSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <div className="h-screen max-h-screen w-screen overflow-hidden flex flex-col">
        <VoiceHeader />
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <VoiceSidebar />
          <main className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden p-3 sm:p-5 md:p-6 bg-[var(--ui-shell-sub,#F8F9FA)] dark:bg-[var(--ui-shell,#0B1730)]">
            <ErrorBoundary sectionName="Voice AI Workspace">{children}</ErrorBoundary>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
