"use client";

import { useState, useEffect, useCallback } from 'react';
import DemoAuthService, { DemoSession, DemoUser, DemoRole } from '@/services/demoAuth';

export function useDemoAuth() {
  const [session, setSession] = useState<DemoSession | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const service = DemoAuthService.getInstance();
    
    // Initial hydration after client mount to prevent SSR mismatch
    setSession(service.getSession());
    setIsInitialized(true);

    const unsubscribe = service.subscribe((newSession) => {
      setSession(newSession);
      setIsInitialized(true);
    });

    return unsubscribe;
  }, []);

  const login = useCallback(
    async (role: DemoRole, email: string, pass: string, remember: boolean = false) => {
      return DemoAuthService.getInstance().login(role, email, pass, remember);
    },
    []
  );

  const logout = useCallback(() => {
    DemoAuthService.getInstance().logout();
  }, []);

  return {
    session,
    user: session ? session.user : null,
    role: session ? session.role : null,
    isAuthenticated: session !== null,
    isInitialized,
    login,
    logout,
  };
}

export default useDemoAuth;
