import { useState, useEffect, useCallback } from 'react';
import AuthService, { AuthState, LoginCredentials, User } from '@/services/AuthService';

/** SSR-safe empty auth — never seed from localStorage in useState (hydration #418). */
const EMPTY_AUTH_STATE: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>(EMPTY_AUTH_STATE);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const authService = AuthService.getInstance();

    // Subscribe to auth state changes
    const unsubscribe = authService.subscribe((newState) => {
      setAuthState(newState);
      setIsInitialized(true);
    });

    // Hydrate from AuthService after mount (localStorage-backed on client)
    setAuthState(authService.getState());
    setIsInitialized(true);

    return unsubscribe;
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<User> => {
    return AuthService.getInstance().login(credentials);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    return AuthService.getInstance().logout();
  }, []);

  const refreshPermissions = useCallback(async (): Promise<void> => {
    return AuthService.getInstance().refreshUserPermissions();
  }, []);

  const hasPermission = useCallback((resource: string, action: string): boolean => {
    return AuthService.getInstance().hasPermission(resource, action);
  }, []);

  const hasRole = useCallback((roleId: string): boolean => {
    return AuthService.getInstance().hasRole(roleId);
  }, []);

  const hasAnyRole = useCallback((roleIds: string[]): boolean => {
    return AuthService.getInstance().hasAnyRole(roleIds);
  }, []);

  const getCurrentUser = useCallback((): User | null => {
    return AuthService.getInstance().getCurrentUser();
  }, []);

  const isAuthenticated = useCallback((): boolean => {
    return AuthService.getInstance().isAuthenticated();
  }, []);

  const getToken = useCallback((): string | null => {
    return AuthService.getInstance().getToken();
  }, []);

  return {
    // State
    user: authState.user,
    isAuthenticated: authState.isAuthenticated,
    isLoading: authState.isLoading,
    error: authState.error,
    isInitialized,

    // Actions
    login,
    logout,
    refreshPermissions,
    hasPermission,
    hasRole,
    hasAnyRole,
    getCurrentUser,
    checkAuth: isAuthenticated,
    getToken,
  };
} 