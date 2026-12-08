"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import DemoAuthService from "@/services/demoAuth";

// Public routes that never require authentication
const PUBLIC_ROUTES = ["/login", "/signin", "/error", "/not-found", "/404"];

export default function DemoAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC_ROUTES.some((r) => pathname?.startsWith(r));

  const [isChecking, setIsChecking] = useState(!isPublic);
  const [isAllowed, setIsAllowed] = useState(isPublic);

  useEffect(() => {
    const authService = DemoAuthService.getInstance();
    const isCurrentPublic = PUBLIC_ROUTES.some((r) => pathname?.startsWith(r));

    if (!authService.isAuthenticated() && !isCurrentPublic) {
      setIsAllowed(false);
      setIsChecking(false);
      const target = !pathname || pathname === "/" ? "/hub" : pathname;
      router.replace(`/login?returnUrl=${encodeURIComponent(target)}`);
      return;
    }

    setIsAllowed(true);
    setIsChecking(false);
  }, [pathname, router]);

  // While determining auth state, show a clean enterprise loading placeholder
  if (isChecking && !isPublic) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#050816] text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <p className="text-xs font-semibold tracking-wide text-slate-300">
            ORBIT Enterprise &bull; Verifying Workspace Session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAllowed && !isPublic) {
    return null;
  }

  return <>{children}</>;
}
