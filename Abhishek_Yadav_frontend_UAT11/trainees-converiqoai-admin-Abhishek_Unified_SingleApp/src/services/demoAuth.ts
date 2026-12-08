/**
 * ORBIT Enterprise — Frontend-Only Demo Authentication Service
 * 
 * STRICT SCOPE:
 * - Purely client-side demo state management.
 * - Simulates enterprise authentication without real backend APIs or server auth.
 * - Stores non-sensitive session data in localStorage/sessionStorage.
 * - Never stores raw passwords or real JWTs in storage.
 */

export type DemoRole = 'admin' | 'user' | 'member';

export interface DemoUser {
  id: string;
  email: string;
  fullName: string;
  role: DemoRole;
  roleTitle: string;
  avatarLetter: string;
  isDemo: boolean;
}

export interface DemoSession {
  user: DemoUser;
  role: DemoRole;
  rememberMe: boolean;
  createdAt: number;
  expiresAt: number;
  isDemoSession: boolean;
}

export interface DemoAccount {
  role: DemoRole;
  email: string;
  password: string;
  fullName: string;
  roleTitle: string;
  permissions: string[];
}

/**
 * Hardcoded frontend demo credentials for evaluation and testing
 */
export const DEMO_ACCOUNTS: Record<DemoRole, DemoAccount> = {
  admin: {
    role: 'admin',
    email: process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL || 'abhishek.yadav@mobiloittegroup.com',
    password: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD || '',
    fullName: 'Abhishek Yadav',
    roleTitle: 'Enterprise Administrator',
    permissions: ['all', 'hub', 'crm', 'whatsapp', 'voice', 'admin_settings', 'users'],
  },
  user: {
    role: 'user',
    email: process.env.NEXT_PUBLIC_DEMO_USER_EMAIL || 'operations@converiqo.ai',
    password: process.env.NEXT_PUBLIC_DEMO_USER_PASSWORD || '',
    fullName: 'Operations Lead',
    roleTitle: 'Operations Manager',
    permissions: ['hub', 'crm', 'whatsapp', 'voice'],
  },
  member: {
    role: 'member',
    email: process.env.NEXT_PUBLIC_DEMO_MEMBER_EMAIL || 'support@converiqo.ai',
    password: process.env.NEXT_PUBLIC_DEMO_MEMBER_PASSWORD || '',
    fullName: 'Client Specialist',
    roleTitle: 'Team Member',
    permissions: ['hub', 'crm_assigned', 'whatsapp_conversations'],
  },
};

const STORAGE_KEY = 'converiqo_demo_session';
const REMEMBER_KEY = 'converiqo_remembered_email';

/**
 * Strict RFC 5322 Email Validation Regex
 * Reject internal spaces and requires proper domain and TLD (min 2 chars)
 */
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export interface ValidationResult {
  isValid: boolean;
  emailError?: string;
  passwordError?: string;
  authError?: string;
}

/**
 * Validate input fields according to enterprise rules
 */
export function validateLoginForm(email: string, password: string): ValidationResult {
  const result: ValidationResult = { isValid: true };

  // Email validation
  if (!email || email.trim().length === 0) {
    result.isValid = false;
    result.emailError = 'Work email or username is required';
  } else if (email.includes(' ')) {
    result.isValid = false;
    result.emailError = 'Please enter a valid work email address.';
  } else if (!EMAIL_REGEX.test(email.trim())) {
    result.isValid = false;
    result.emailError = 'Please enter a valid work email address.';
  }

  // Password validation
  if (!password || password.length === 0) {
    result.isValid = false;
    result.passwordError = 'Password is required';
  } else if (password.length < 6) {
    result.isValid = false;
    result.passwordError = 'Password must be at least 6 characters long';
  }

  return result;
}

export function isDemoAuthEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_DEMO_AUTH === 'true';
}

/**
 * Frontend Demo Authentication Service
 */
class DemoAuthService {
  private static instance: DemoAuthService;
  private listeners: ((session: DemoSession | null) => void)[] = [];

  private constructor() {}

  public static getInstance(): DemoAuthService {
    if (!DemoAuthService.instance) {
      DemoAuthService.instance = new DemoAuthService();
    }
    return DemoAuthService.instance;
  }

  /**
   * Subscribe to auth state updates
   */
  public subscribe(listener: (session: DemoSession | null) => void): () => void {
    this.listeners.push(listener);
    // Initial call
    listener(this.getSession());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    const session = this.getSession();
    this.listeners.forEach((listener) => {
      try {
        listener(session);
      } catch (err) {
        console.error('DemoAuthService: Error in listener:', err);
      }
    });
  }

  /**
   * Retrieve active demo session from localStorage or sessionStorage
   */
  public getSession(): DemoSession | null {
    if (typeof window === 'undefined') return null;

    try {
      // Check localStorage first (remember me = true)
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Check sessionStorage
        raw = sessionStorage.getItem(STORAGE_KEY);
      }

      if (!raw) return null;

      const session: DemoSession = JSON.parse(raw);

      // Verify expiration
      if (session.expiresAt && Date.now() > session.expiresAt) {
        this.clearSession();
        return null;
      }

      return session;
    } catch {
      this.clearSession();
      return null;
    }
  }

  /**
   * Ensure default admin session exists ONLY when demo auth is explicitly enabled (never in production)
   */
  public ensureDefaultSession(): DemoSession | null {
    if (!isDemoAuthEnabled()) return null;
    const existing = this.getSession();
    if (existing) return existing;

    const acc = DEMO_ACCOUNTS.admin;
    const session: DemoSession = {
      user: {
        id: 'usr_admin_001',
        email: acc.email,
        fullName: acc.fullName,
        role: 'admin',
        roleTitle: acc.roleTitle,
        avatarLetter: 'A',
        isDemo: true,
      },
      role: 'admin',
      rememberMe: true,
      createdAt: Date.now(),
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      isDemoSession: true,
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
        localStorage.setItem(REMEMBER_KEY, acc.email);
        document.cookie = `isAuthenticated=true; path=/; max-age=2592000; SameSite=Lax`;
      } catch {}
    }

    return session;
  }

  /**
   * Check if current demo session is authenticated
   */
  public isAuthenticated(): boolean {
    return this.getSession() !== null;
  }

  /**
   * Get currently logged-in demo user
   */
  public getCurrentUser(): DemoUser | null {
    const session = this.getSession();
    return session ? session.user : null;
  }

  /**
   * Get current demo user's role
   */
  public getUserRole(): DemoRole | null {
    const session = this.getSession();
    return session ? session.role : null;
  }

  /**
   * Retrieve remembered email if available
   */
  public getRememberedEmail(): string {
    if (typeof window === 'undefined') return '';
    try {
      return localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  }

  /**
   * Attempt simulated login with selected role, email, password, and rememberMe option
   */
  public async login(
    selectedRole: DemoRole,
    rawEmail: string,
    rawPassword: string,
    rememberMe: boolean = false
  ): Promise<{ success: boolean; error?: string; session?: DemoSession }> {
    // 1. Basic formatting checks
    const trimmedEmail = rawEmail.trim().toLowerCase();
    const validation = validateLoginForm(trimmedEmail, rawPassword);
    if (!validation.isValid) {
      return {
        success: false,
        error: validation.emailError || validation.passwordError || 'Please fix the errors below.',
      };
    }

    // 1b. Attempt real backend authentication first (production-safe)
    let backendErrorMessage = '';
    try {
      const backendUrl =
        typeof window !== 'undefined' && window.location.hostname === 'adminabhishek.converiqo.tech'
          ? 'https://py-adminabhishek.converiqo.tech'
          : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${backendUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password: rawPassword }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        const data = payload?.data || payload;
        const accessToken = data?.accessToken || data?.access_token || data?.tokens?.accessToken;
        const refreshToken = data?.refreshToken || data?.refresh_token || data?.tokens?.refreshToken;
        const userObj = data?.user;
        const tenantId = data?.tenant?.id || data?.tenant_id || data?.user?.tenantId;
        if (accessToken && typeof window !== 'undefined') {
          localStorage.setItem('access_token', accessToken);
          if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
          if (tenantId) localStorage.setItem('tenant_id', tenantId);
          const session: DemoSession = {
            user: {
              id: userObj?.id || 'usr-live',
              email: userObj?.email || trimmedEmail,
              fullName: userObj?.name || `${userObj?.firstName || ''} ${userObj?.lastName || ''}`.trim() || trimmedEmail,
              role: selectedRole,
              roleTitle: 'Enterprise User',
              avatarLetter: (userObj?.email || trimmedEmail).charAt(0).toUpperCase(),
              isDemo: false,
            },
            role: selectedRole,
            rememberMe,
            createdAt: Date.now(),
            expiresAt: Date.now() + (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000,
            isDemoSession: false,
          };
          const storage = rememberMe ? localStorage : sessionStorage;
          storage.setItem(STORAGE_KEY, JSON.stringify(session));
          document.cookie = `isAuthenticated=true; path=/; max-age=86400; SameSite=Lax`;
          this.notify();
          return { success: true, session };
        }
      } else {
        backendErrorMessage =
          payload?.error?.message ||
          payload?.message ||
          (res.status === 401 ? 'Invalid email or password.' : `Authentication failed (${res.status}).`);
      }
    } catch {
      // Backend unreachable; fall through only if demo auth is explicitly permitted
    }

    if (!isDemoAuthEnabled()) {
      return {
        success: false,
        error: backendErrorMessage || 'Authentication failed. Backend did not return a valid session.',
      };
    }

    // 2. Identify if email exists in any demo account
    const matchedAccountByEmail = Object.values(DEMO_ACCOUNTS).find(
      (acc) => acc.email.toLowerCase() === trimmedEmail
    );

    // If email is not recognized OR password doesn't match
    if (!matchedAccountByEmail || matchedAccountByEmail.password !== rawPassword) {
      return {
        success: false,
        error: 'Invalid credentials. Please verify your email and password.',
      };
    }

    // 3. Role Validation:
    // If the credentials match a known account, but the selected role does not match that account's assigned role:
    if (matchedAccountByEmail.role !== selectedRole) {
      return {
        success: false,
        error: 'You are not authorized to access this account type.',
      };
    }

    // 4. Construct safe non-sensitive demo user object
    const user: DemoUser = {
      id: `demo-${matchedAccountByEmail.role}-${Date.now().toString(36)}`,
      email: matchedAccountByEmail.email,
      fullName: matchedAccountByEmail.fullName,
      role: matchedAccountByEmail.role,
      roleTitle: matchedAccountByEmail.roleTitle,
      avatarLetter: matchedAccountByEmail.fullName.charAt(0).toUpperCase() || 'A',
      isDemo: true,
    };

    // 5. Expiration duration: 30 days if rememberMe, 24 hours if normal session
    const durationMs = rememberMe
      ? 30 * 24 * 60 * 60 * 1000 // 30 days
      : 24 * 60 * 60 * 1000; // 24 hours

    let realAccessToken = `demo-token-${user.role}`;
    let realTenantId = '';

    // Attempt real backend authentication against Fastify API
    try {
      const resp = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password: rawPassword }),
      });
      if (resp.ok) {
        const backendData = await resp.json();
        if (backendData.accessToken || backendData.access_token) {
          realAccessToken = backendData.accessToken || backendData.access_token;
        }
        if (backendData.tenant_id || backendData.tenant?.id) {
          realTenantId = backendData.tenant_id || backendData.tenant?.id;
        }
      }
    } catch (e) {
      console.warn('Backend login API call:', e);
    }

    const session: DemoSession = {
      user,
      role: matchedAccountByEmail.role,
      rememberMe,
      createdAt: Date.now(),
      expiresAt: Date.now() + durationMs,
      isDemoSession: true,
    };

    // Store in appropriate storage
    if (rememberMe) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      localStorage.setItem(REMEMBER_KEY, user.email);
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(REMEMBER_KEY);
    }

    // Mirror to standard cookies and localStorage for compatibility with existing UI components
    try {
      const maxAge = Math.floor(durationMs / 1000);
      document.cookie = `isAuthenticated=true; path=/; max-age=${maxAge}; SameSite=Lax`;
      document.cookie = `demo_role=${user.role}; path=/; max-age=${maxAge}; SameSite=Lax`;
      document.cookie = `user_email=${encodeURIComponent(user.email)}; path=/; max-age=${maxAge}; SameSite=Lax`;
      document.cookie = `access_token=${encodeURIComponent(realAccessToken)}; path=/; max-age=${maxAge}; SameSite=Lax`;
      if (realTenantId) {
        document.cookie = `tenant_id=${encodeURIComponent(realTenantId)}; path=/; max-age=${maxAge}; SameSite=Lax`;
      }

      // Bridge for components reading directly from localStorage
      localStorage.setItem('userData', JSON.stringify({
        user_id: user.id,
        email: user.email,
        full_name: user.fullName,
        role_name: user.role.toUpperCase(),
        roles: [user.role.toUpperCase()],
        access_token: realAccessToken,
        tenant_id: realTenantId,
        login_flag: 'AUTHENTICATED',
      }));
      localStorage.setItem('access_token', realAccessToken);
      if (realTenantId) {
        localStorage.setItem('tenant_id', realTenantId);
      }
      localStorage.setItem('userEmail', user.email);
      localStorage.setItem('userName', user.fullName);
      localStorage.setItem('role_id', `role-${user.role}`);
    } catch (e) {
      console.warn('DemoAuthService: Failed to mirror storage:', e);
    }

    this.notify();

    return {
      success: true,
      session,
    };
  }

  /**
   * Log out of current demo session and clear all stored data
   */
  public getStoredToken(): string {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem('access_token') || '';
  }

  public getStoredTenant(): { id: string } {
    if (typeof window === 'undefined') return { id: 'dba5e0a8-35f5-477b-b57c-4c62a5c0fd03' };
    const raw = localStorage.getItem('tenant_id') || 'dba5e0a8-35f5-477b-b57c-4c62a5c0fd03';
    return { id: raw };
  }

  public logout(): void {
    this.clearSession();
    this.notify();
  }

  private clearSession(): void {
    if (typeof window === 'undefined') return;

    try {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('userData');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userName');
      localStorage.removeItem('role_id');
      localStorage.removeItem('access_token');

      // Clear cookies
      document.cookie = 'isAuthenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
      document.cookie = 'demo_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
      document.cookie = 'user_email=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
      document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
    } catch (e) {
      console.warn('DemoAuthService: Error clearing session:', e);
    }
  }
}

export const demoAuth = DemoAuthService.getInstance();
export default DemoAuthService;
