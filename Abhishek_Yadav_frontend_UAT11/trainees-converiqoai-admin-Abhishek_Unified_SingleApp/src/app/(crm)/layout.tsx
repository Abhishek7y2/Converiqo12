"use client";

import React from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import { SidebarProvider } from "@/context/SidebarContext";
import { TourProvider } from "@/context/TourContext";
import { CrmRealtimeProvider } from "@/context/CrmRealtimeContext";
import GuidedTourModal from "@/components/tour/GuidedTourModal";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <TourProvider>
        <div className="h-screen max-h-screen w-screen overflow-hidden flex flex-col bg-white dark:bg-[#08111F]">
          {/* Global CRM Top Navigation Header */}
          <Header />

          {/* Main workspace area below top navigation bar */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <Sidebar />
            <main className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-5 bg-white dark:bg-[#08111F]">
              <ErrorBoundary sectionName="CRM Workspace">
                <CrmRealtimeProvider>{children}</CrmRealtimeProvider>
              </ErrorBoundary>
            </main>
          </div>
        </div>
        <GuidedTourModal />
      </TourProvider>
    </SidebarProvider>
  );
}
