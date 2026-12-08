import { loginWithDevice } from '@/utils/api';
import { safeParseJson } from '@/utils/jsonUtils';
import { RBAC_CONFIG } from '@/utils/config';
import { clearChatData, clearAllUserData } from '@/utils/cookieUtils';
import { logger } from '@/utils/logger';
import { ACCESS_TOKEN_SECONDS } from '@/config/sessionConfig';
import InactivityService from './InactivityService';
import SessionManager from './SessionManager';
import RouteProtectionService from './RouteProtectionService';
import { isNetworkError } from './api/offlineHandler';

export interface User {
  user_id: string;
  email: string;
  full_name: string;
  role_id: string;
  role_name?: string;
  roles?: string[]; // Array of role names for role detection
  permissions?: string[];
  access_token: string;
  login_flag: string;
  csrf_token?: string;
  session_id?: string;
  device_type?: string;
  device_name?: string;
  expires_at?: string;
  business_info?: Record<string, unknown>;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface LoginCredentials {
  identifier: string;
  password: string;
  device_type?: string;
}

export interface Permission {
  resource: string;
  action: string;
  allowed: boolean;
}

class AuthService {
  private static instance: AuthService;
  private authState: AuthState = {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
  };

  private listeners: ((state: AuthState) => void)[] = [];
  private sessionManager: SessionManager;

  private constructor() {
    this.sessionManager = SessionManager.getInstance();
    this.initializeAuth();
  }

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  private initializeAuth(): void {
    // Check for existing authentication on app start
    const token = this.getTokenFromStorage();
    const userData = this.getUserData();

    if (token && userData) {
      this.authState.user = userData;
      this.authState.isAuthenticated = true;
      this.notifyListeners();

      // Automatically sync latest user profile from server in background
      if (typeof window !== 'undefined') {
        setTimeout(() => {
          this.refreshCurrentUser().catch((err) => {
            if (!isNetworkError(err)) {
              console.warn('Background user profile sync warning:', err);
            }
          });
        }, 50);
      }
    }
  }

  private getTokenFromStorage(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('access_token');
  }

  private getUserData(): User | null {
    if (typeof window === 'undefined') return null;

    try {
      const userData = localStorage.getItem('userData');
      if (!userData) return null;

      const user = safeParseJson<User>(userData);
      if (!user) return null;

      // Backward compatibility: Ensure roles array exists
      // If user was logged in before we added the roles field, create it from role_name
      if (!user.roles) {
        if (user.role_name) {
          user.roles = [user.role_name];
        } else {
          // Try to get role_name from loginResponse as fallback
          try {
            const loginResponse = localStorage.getItem('loginResponse');
            if (loginResponse) {
              const loginData = safeParseJson<Record<string, unknown>>(loginResponse);
              if (loginData) {
                if (typeof loginData.role_name === 'string') {
                  user.role_name = loginData.role_name;
                  user.roles = [loginData.role_name];
                } else if (Array.isArray(loginData.roles)) {
                  user.roles = loginData.roles as string[];
                }
              }
            }
          } catch (e) {
            logger.warn('Could not parse loginResponse for role migration:', e);
          }
        }

        // Update localStorage with migrated data if roles were added
        if (user.roles) {
          localStorage.setItem('userData', JSON.stringify(user));
        }
      }

      return user;
    } catch (error) {
      logger.error('Error parsing user data:', error);
      return null;
    }
  }

  private setToken(token: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('access_token', token);
    // Also set as cookie for middleware access
    // Align cookie TTL with access token lifetime (not 7d session absolute)
    const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `access_token=${token}; path=/; max-age=${ACCESS_TOKEN_SECONDS}; SameSite=Lax${secure}`;
  }

  private setUserData(user: User): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('userData', JSON.stringify(user));
  }

  private clearAuthData(): void {
    if (typeof window === 'undefined') return;

    // Clear authentication data
    localStorage.removeItem('access_token');
    localStorage.removeItem('userData');
    localStorage.removeItem('loginResponse');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('user_id');
    localStorage.removeItem('role_id');
    localStorage.removeItem('login_flag');
    localStorage.removeItem('full_name');
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('jwtToken');
    localStorage.removeItem('userType');
    localStorage.removeItem('session_id');
    localStorage.removeItem('XSRF-TOKEN');
    localStorage.removeItem('userName');
    localStorage.removeItem('user_email');
    localStorage.removeItem('user_roles');
    sessionStorage.removeItem('isLoggingOut');

    // Clear all chat-related data using utility function
    clearChatData();

    // Clear other UI state
    localStorage.removeItem('whatsappCredentials');

    // Clear cookies with multiple domain/path combinations to ensure they're removed
    const cookieOptions = [
      'path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT',
      'path=/; domain=; expires=Thu, 01 Jan 1970 00:00:00 GMT',
      'path=/; domain=localhost; expires=Thu, 01 Jan 1970 00:00:00 GMT',
      'path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict; Secure',
      'path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure',
    ];

    cookieOptions.forEach(options => {
      document.cookie = `access_token=; ${options}`;
      document.cookie = `isAuthenticated=; ${options}`;
      document.cookie = `XSRF-TOKEN=; ${options}`;
      document.cookie = `token=; ${options}`;
      document.cookie = `refresh_token=; ${options}`;
      document.cookie = `user_id=; ${options}`;
      document.cookie = `user_email=; ${options}`;
      document.cookie = `user_roles=; ${options}`;
      document.cookie = `role_id=; ${options}`;
    });
  }

  /**
   * Clear expired/invalid session without navigating to /logout.
   * Used when an API returns 401 while the UI still thinks the user is logged in.
   */
  public clearStaleSession(): void {
    this.clearAuthData();
    this.authState = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    };
    this.notifyListeners();
  }

  private notifyListeners(): void {
    this.listeners.forEach(listener => listener(this.authState));
  }

  public subscribe(listener: (state: AuthState) => void): () => void {
    this.listeners.push(listener);
    listener(this.authState);

    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public async login(credentials: LoginCredentials): Promise<User> {
    this.authState.isLoading = true;
    this.authState.error = null;
    this.notifyListeners();

    try {
      // Use the new loginWithDevice API for better session management
      const response = await loginWithDevice({
        identifier: credentials.identifier,
        password: credentials.password,
        device_type: credentials.device_type || 'Web'
      });

      // Prefer full name from business_info when not present at top-level
      const resolvedFullName =
        response?.full_name ||
        response?.business_info?.full_name ||
        (response?.email ? String(response.email).split('@')[0] : '');

      // Extract roles array from response (backend might send roles, roleNames, or role_name)
      const rolesArray = response.roles ||
        response.roleNames ||
        (response.role_name ? [response.role_name] : []);

      const user: User = {
        user_id: response.user_id,
        email: response.email,
        full_name: resolvedFullName,
        role_id: response.roleIds?.[0] || response.role_id, // Handle both roleIds array and role_id string
        role_name: response.role_name, // Keep role_name for backward compatibility
        roles: rolesArray, // Add roles array for getUserRole function
        access_token: response.access_token,
        login_flag: response.login_flag,
        csrf_token: response.csrf_token,
        session_id: response.session_id,
        device_type: response.device_type,
        device_name: response.device_name,
        expires_at: response.expires_at,
        business_info: response.business_info,
      };

      // Store authentication data
      this.setToken(response.access_token);
      this.setUserData(user);

      // Set CSRF token cookie for frontend use (if backend does not already do this)
      if (typeof window !== 'undefined' && response.csrf_token) {
        document.cookie = `XSRF-TOKEN=${response.csrf_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax; Secure`;
        // Also mirror in localStorage for easy header injection fallback
        try { localStorage.setItem('XSRF-TOKEN', response.csrf_token); } catch (error) {
          console.warn('Failed to set CSRF token in localStorage:', error);
        }
      }

      // Store complete login response for business info access
      if (typeof window !== 'undefined') {
        localStorage.setItem('loginResponse', JSON.stringify(response));
        try {
          // Mirror common fields for components that read directly from localStorage
          localStorage.setItem('userName', resolvedFullName || '');
          localStorage.setItem('userEmail', response.email || '');
          if (response.user_id) localStorage.setItem('user_id', response.user_id);
          const derivedRoleId = user.role_id || '';
          if (derivedRoleId) localStorage.setItem('role_id', derivedRoleId);
          if (response.login_flag) localStorage.setItem('login_flag', response.login_flag);
          if (response.session_id) localStorage.setItem('session_id', response.session_id);
        } catch (error) {
          console.warn('Failed to set user data in localStorage:', error);
        }
      }

      // Set authentication cookie and mirror tokens for API calls
      document.cookie = `isAuthenticated=true; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict; Secure`;
      try {
        localStorage.setItem('access_token', response.access_token);
      } catch (error) {
        console.warn('Failed to set access token in localStorage:', error);
      }

      // Update state
      this.authState.user = user;
      this.authState.isAuthenticated = true;
      this.authState.isLoading = false;

      // Flag to force cookie consent check after navigation
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem('showConsentAfterLogin', 'true');
        } catch (error) {
          console.warn('Failed to set showConsentAfterLogin in sessionStorage:', error);
        }
      }

      // Notify listeners immediately
      this.notifyListeners();

      // Force a second notification after a small delay to ensure all components are updated
      setTimeout(() => {
        this.notifyListeners();
      }, 100);

      // Dispatch custom event for cookie banner
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('userLoggedIn', {
          detail: { user, sessionInfo: response }
        }));
      }

      // Initialize route protection services after successful login
      try {
        // Import services dynamically to avoid circular dependencies
        const { default: RouteGuard } = await import('./RouteGuard');
        const { default: NavigationService } = await import('./NavigationService');

        // Initialize services in parallel; warm sidebar routes so admin paints without a loading flash
        await Promise.all([
          RouteGuard.getInstance().initialize(),
          NavigationService.getInstance().initialize(),
          RouteProtectionService.getInstance().getUserPaths(true),
        ]);

        // Also mirror accessible routes into the middleware cookie (5 min TTL)
        try {
          const routes = RouteProtectionService.getInstance().readPersistedAccessibleRoutes();
          if (routes.length > 0 && typeof document !== 'undefined') {
            document.cookie = `accessible_routes=${encodeURIComponent(JSON.stringify(routes))}; path=/; max-age=300; SameSite=Strict`;
          }
        } catch {
          /* ignore cookie write failures */
        }

        // Start inactivity tracking after successful login
        InactivityService.getInstance().start();

        // Start session activity tracking
        this.sessionManager.startActivityTracking();
      } catch (error) {
        console.error('AuthService: Error initializing route protection services:', error);
        // Don't fail login if route protection initialization fails
      }

      return user;
    } catch (error) {
      this.authState.error = error instanceof Error ? error.message : 'Login failed';
      this.authState.isLoading = false;
      this.notifyListeners();
      throw error;
    }
  }

  public async logout(logoutAll: boolean = false): Promise<void> {
    // ─── STEP 1: Immediately clear all local auth data ───────────────────────
    // Do this first so the UI reflects "logged out" state right away,
    // regardless of whether the backend API call succeeds or takes too long.
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('isLoggingOut', 'true');
    }

    // Stop frontend services immediately
    try { InactivityService.getInstance().stop(); } catch { /* ignore */ }
    try { this.sessionManager.stopActivityTracking(); } catch { /* ignore */ }

    // Clear all local authentication data instantly
    this.clearAuthData();
    try { clearAllUserData(); } catch { /* ignore */ }
    try { RouteProtectionService.getInstance().clearAllCaches(); } catch { /* ignore */ }

    // Also clear the accessible_routes cookie used by middleware
    if (typeof document !== 'undefined') {
      document.cookie = 'accessible_routes=; path=/; max-age=0; SameSite=Strict';
      document.cookie = 'accessible_routes=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }

    // Update auth state to logged-out immediately
    this.authState.user = null;
    this.authState.isAuthenticated = false;
    this.authState.error = null;
    this.notifyListeners();

    // Dispatch logout event to notify all components
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('userLoggedOut', {
        detail: { timestamp: Date.now(), logoutAll }
      }));
    }

    // ─── STEP 2: Navigate to the dedicated logout page ─────────────────────
    // /logout first wipes localStorage + cookies in JS (so AuthService cannot
    // re-initialize from stale localStorage on the next page load), then calls
    // /api/auth/logout which clears cookies server-side and 302-redirects to
    // /signin with a guaranteed-clean cookie jar.
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }

    // ─── STEP 3: Fire backend logout call in the background ──────────────────
    // We do NOT await this — the redirect has already happened.
    // This notifies the backend to invalidate the server-side session.
    try {
      if (logoutAll) {
        this.sessionManager.logoutAllSessions().catch(() => { /* background */ });
      } else {
        this.sessionManager.logoutCurrentSession().catch(() => { /* background */ });
      }
    } catch {
      // Ignore — redirect already happened
    }
  }

  // Legacy error-path kept for safety (should never be reached now)
  private _legacyLogoutFallback(logoutAll: boolean, error: unknown): void {
    this.clearAuthData();
    try { clearAllUserData(); } catch { /* ignore */ }
    try { InactivityService.getInstance().stop(); } catch { /* ignore */ }
    try { this.sessionManager.stopActivityTracking(); } catch { /* ignore */ }

    this.authState.user = null;
    this.authState.isAuthenticated = false;
    this.notifyListeners();

    // Dispatch custom event to notify other components about logout
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('userLoggedOut', {
        detail: {
          timestamp: Date.now(),
          logoutAll,
          error: error instanceof Error ? error.message : 'Logout failed'
        }
      }));
    }

    // Force redirect via dedicated logout page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }

  public getCurrentUser(): User | null {
    return this.authState.user;
  }

  public isAuthenticated(): boolean {
    return this.authState.isAuthenticated;
  }

  public getToken(): string | null {
    return this.getTokenFromStorage();
  }

  public async refreshUserPermissions(): Promise<void> {
    if (!this.authState.user) return;

    try {
      // Fetch updated user permissions from backend
      const response = await fetch(`${RBAC_CONFIG.BACKEND_URL}${RBAC_CONFIG.API_ENDPOINTS.USER_ROUTES}`, {
        headers: {
          'Authorization': `Bearer ${this.getTokenFromStorage()}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        this.authState.user.permissions = data.permissions;
        this.setUserData(this.authState.user);
        this.notifyListeners();
      }
    } catch (error) {
      // Error refreshing permissions - log warning
      console.warn('Error refreshing user permissions:', error);
    }
  }

  public hasPermission(resource: string, action: string): boolean {
    if (!this.authState.user?.permissions) return false;

    const permission = `${resource}:${action}`;
    return this.authState.user.permissions.includes(permission);
  }

  public hasRole(roleId: string): boolean {
    return this.authState.user?.role_id === roleId;
  }

  public hasAnyRole(roleIds: string[]): boolean {
    return roleIds.includes(this.authState.user?.role_id || '');
  }

  public getState(): AuthState {
    return { ...this.authState };
  }

  public getLoginResponse(): User | null {
    if (typeof window === 'undefined') return null;

    try {
      const loginResponse = localStorage.getItem('loginResponse');
      return loginResponse ? JSON.parse(loginResponse) : null;
    } catch (error) {
      // Error parsing login response - log warning and return null
      console.warn('Error parsing login response:', error);
      return null;
    }
  }

  public setError(error: string | null): void {
    this.authState.error = error;
    this.notifyListeners();
  }

  public clearError(): void {
    this.authState.error = null;
    this.notifyListeners();
  }

  /**
   * Update the current authenticated user's profile in memory and localStorage,
   * then notify all subscribers (useAuth, UserDropdown, AppSidebar, HomePage, etc.)
   */
  public updateUserProfile(updates: Partial<User>): void {
    if (!this.authState.user) return;

    const updatedUser: User = {
      ...this.authState.user,
      ...updates,
    };

    this.authState.user = updatedUser;
    this.setUserData(updatedUser);

    if (updates.full_name) {
      try {
        localStorage.setItem('userName', updates.full_name);
        localStorage.setItem('full_name', updates.full_name);
      } catch (e) {
        console.warn('Failed to update userName in storage:', e);
      }
    }

    if (updates.email) {
      try {
        localStorage.setItem('userEmail', updates.email);
      } catch (e) {
        console.warn('Failed to update userEmail in storage:', e);
      }
    }

    this.notifyListeners();

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('userProfileUpdated', {
          detail: { user: updatedUser },
        })
      );
    }
  }

  /**
   * Fetch current user's profile from the backend to ensure full_name and details
   * match MongoDB, rather than an email-prefix fallback.
   */
  public async refreshCurrentUser(): Promise<User | null> {
    const token = this.getTokenFromStorage();
    if (!token) return null;

    try {
      // 1. Try dedicated /api/v1/users/me endpoint
      const response = await fetch('/api/v1/users/me', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
        credentials: 'include',
      });

      if (response.status === 401) {
        // Genuine authentication expiration - clear invalid credentials
        this.clearAuthData();
        return null;
      }

      if (response.ok) {
        const data = await response.json();
        const freshFullName = data.full_name || data.fullName;
        if (freshFullName && (!this.authState.user || this.authState.user.full_name !== freshFullName)) {
          this.updateUserProfile({
            full_name: freshFullName,
            ...(data.role_name ? { role_name: data.role_name } : {}),
            ...(data.roles ? { roles: data.roles } : {}),
            ...(data.login_flag ? { login_flag: data.login_flag } : {}),
          });
        }
        return this.authState.user;
      }
    } catch (e) {
      if (!isNetworkError(e)) {
        console.warn('Error refreshing current user from /api/v1/users/me:', e);
      }
    }

    // 2. Fallback: query /api/v1/users and find by email or id if possible
    try {
      const email = this.authState.user?.email || (typeof window !== 'undefined' ? localStorage.getItem('userEmail') : null);
      if (email) {
        const usersRes = await fetch('/api/v1/users?online_only=false&include_offline=true', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json',
          },
          credentials: 'include',
        });
        if (usersRes.status === 401) {
          this.clearAuthData();
          return null;
        }
        if (usersRes.ok) {
          const list = await usersRes.json();
          if (Array.isArray(list)) {
            const me = list.find((u: { email?: string; id?: string }) => 
              (u.email && u.email.toLowerCase() === email.toLowerCase()) ||
              (this.authState.user?.user_id && u.id === this.authState.user.user_id)
            );
            if (me && (me.fullName || me.full_name)) {
              const freshFullName = me.fullName || me.full_name;
              this.updateUserProfile({
                full_name: freshFullName,
                ...(me.userRoles ? { role_name: me.userRoles } : {}),
              });
              return this.authState.user;
            }
          }
        }
      }
    } catch (e) {
      if (!isNetworkError(e)) {
        console.warn('Error in fallback user refresh:', e);
      }
    }

    return this.authState.user;
  }

  // Session Management Methods
  public getSessionManager(): SessionManager {
    return this.sessionManager;
  }

  public async refreshToken(): Promise<unknown> {
    try {
      return await this.sessionManager.refreshToken();
    } catch (error) {
      // Error refreshing token - silent handling
      // If refresh fails, logout user
      await this.logout();
      throw error;
    }
  }

  public async getSessions() {
    return await this.sessionManager.getSessions();
  }

  public async logoutAllDevices(): Promise<void> {
    return await this.logout(true);
  }

  public async revokeSession(sessionId: string) {
    return await this.sessionManager.revokeSession(sessionId);
  }

  public async getMyActivity() {
    return await this.sessionManager.getMyActivity();
  }

  public async clearUserCache() {
    return await this.sessionManager.clearUserCache();
  }

  public subscribeToSessions(listener: (sessions: unknown[]) => void) {
    return this.sessionManager.subscribeToSessions(listener);
  }

  public subscribeToPresence(listener: (presence: unknown) => void) {
    return this.sessionManager.subscribeToPresence(listener);
  }
}

export default AuthService; 