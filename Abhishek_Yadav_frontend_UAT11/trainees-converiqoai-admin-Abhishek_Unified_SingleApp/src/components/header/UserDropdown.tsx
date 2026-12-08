"use client";

import { getBackendUrl } from '@/config/urls';
import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import { getDomain } from '@/utils/domainConfig';
import AuthService from '@/services/AuthService';
import { useRouteProtection } from '@/hooks/useRouteProtection';
import { useAuth } from '@/hooks/useAuth';
// import { getLogoUrl } from '@/utils/s3Config';

// Helper function to format role name for display
const formatRoleName = (role: string | null | undefined): string | null => {
  if (!role) return null;
  
  // Convert role to a readable format
  // e.g., "sales_manager" -> "Sales Manager", "super_admin" -> "Super Admin"
  return role
    .split(/[-_\s]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export default function UserDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  
  // Get user and routes to access role information
  const { user } = useAuth();
  const { userRoutes, userPaths } = useRouteProtection();

  // Minimal shape for fields we read from the stored login response
  interface LoginResponse {
    email?: string;
    business_info?: {
      full_name?: string;
      business_email?: string;
    };
  }

  // Close dropdown when clicking outside or pressing Escape
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isOpen && !target.closest('.dropdown-toggle') && !target.closest('[data-dropdown]')) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

// Helper function to format display name cleanly
const resolveDisplayName = (name?: string | null, email?: string | null): string => {
  if (name && typeof name === "string") {
    const trimmed = name.trim();
    if (trimmed.length > 0) {
      // If name is an email prefix like "shashank.kumar", format to "Shashank Kumar"
      if (trimmed.includes(".") && !trimmed.includes(" ")) {
        return trimmed
          .split(".")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(" ");
      }
      return trimmed;
    }
  }
  if (email && typeof email === "string" && email.includes("@")) {
    const handle = email.split("@")[0];
    return handle
      .split(/[\._-]/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  }
  return "User";
};

  // Get user data from AuthService and localStorage
  React.useEffect(() => {
    const authService = AuthService.getInstance();
    
    // Proactively refresh latest profile from MongoDB in background
    authService.refreshCurrentUser().catch(() => {});

    // Function to update user data
    const updateUserData = () => {
      const currentUser = authService.getCurrentUser();
      const loginResponse = authService.getLoginResponse() as unknown as LoginResponse | null;
      
      if (currentUser) {
        // Prefer full name from user, then business_info, then email username
        const rawName = currentUser.full_name || loginResponse?.business_info?.full_name;
        setUserName(resolveDisplayName(rawName, currentUser.email));
        setUserEmail(currentUser.email || "");
        
        // Get role name - check multiple sources
        let roleName: string | null = null;
        
        // Priority 1: Check user_paths.user_roles from enhanced endpoint (most accurate)
        if (userPaths?.user_paths?.user_roles && Array.isArray(userPaths.user_paths.user_roles) && userPaths.user_paths.user_roles.length > 0) {
          roleName = userPaths.user_paths.user_roles[0]; // Get first role from array
        }
        // Priority 2: Check role_name from user object (from useAuth hook)
        else if (user?.role_name) {
          roleName = user.role_name;
        }
        // Priority 3: Check role_name from currentUser
        else if (currentUser.role_name) {
          roleName = currentUser.role_name;
        }
        // Priority 4: Check roles array from userRoutes (from useRouteProtection - fallback endpoint)
        else if (userRoutes?.roles && Array.isArray(userRoutes.roles) && userRoutes.roles.length > 0) {
          const firstRole = userRoutes.roles[0];
          roleName = typeof firstRole === 'string' ? firstRole : (typeof firstRole === 'object' && firstRole !== null && 'role_name' in firstRole ? String((firstRole as { role_name?: string }).role_name) : String(firstRole));
        }
        // Priority 5: Check localStorage
        else {
          roleName = localStorage.getItem('role_name') || localStorage.getItem('roleName') || localStorage.getItem('userRoles') || null;
        }
        
        setUserRole(roleName);
      } else {
        // Fallback to localStorage or stored login response
        const fromLogin = loginResponse?.business_info?.full_name;
        const emailFromLogin = loginResponse?.business_info?.business_email || loginResponse?.email;
        const storedUserName = fromLogin ||
                              localStorage.getItem('userName') || 
                              sessionStorage.getItem('userName');
        setUserName(resolveDisplayName(storedUserName, emailFromLogin || localStorage.getItem('userEmail')));
        setUserEmail((localStorage.getItem('userEmail') || emailFromLogin || ""));
        
        // Try to get role from localStorage
        const storedRole = localStorage.getItem('role_name') || localStorage.getItem('roleName') || null;
        setUserRole(storedRole);
      }
    };

    // Initial update
    updateUserData();

    // Subscribe to auth state changes
    const unsubscribe = authService.subscribe((authState) => {
      if (authState.user) {
        const lr = AuthService.getInstance().getLoginResponse() as unknown as LoginResponse | null;
        const rawName = authState.user.full_name || lr?.business_info?.full_name;
        setUserName(resolveDisplayName(rawName, authState.user.email));
        setUserEmail(authState.user.email || "");
        
        // Update role name - check multiple sources
        let roleName: string | null = null;
        
        // Priority 1: Check user_paths.user_roles from enhanced endpoint (most accurate)
        if (userPaths?.user_paths?.user_roles && Array.isArray(userPaths.user_paths.user_roles) && userPaths.user_paths.user_roles.length > 0) {
          roleName = userPaths.user_paths.user_roles[0]; // Get first role from array
        }
        // Priority 2: Check role_name from user object (from useAuth hook)
        else if (user?.role_name) {
          roleName = user.role_name;
        }
        // Priority 3: Check role_name from authState.user
        else if (authState.user.role_name) {
          roleName = authState.user.role_name;
        }
        // Priority 4: Check roles array from userRoutes
        else if (userRoutes?.roles && Array.isArray(userRoutes.roles) && userRoutes.roles.length > 0) {
          const firstRole = userRoutes.roles[0];
          roleName = typeof firstRole === 'string' ? firstRole : (typeof firstRole === 'object' && firstRole !== null && 'role_name' in firstRole ? String((firstRole as { role_name?: string }).role_name) : String(firstRole));
        }
        // Priority 5: Check localStorage
        else {
          roleName = localStorage.getItem('role_name') || localStorage.getItem('roleName') || localStorage.getItem('userRoles') || null;
        }
        
        setUserRole(roleName);
      } else {
        setUserName("User");
        setUserEmail("");
        setUserRole(null);
      }
    });

    // Listen to real-time custom event for dynamic user profile updates
    const handleProfileUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ user: { full_name?: string; email?: string } }>;
      if (customEvent.detail?.user) {
        const u = customEvent.detail.user;
        setUserName(resolveDisplayName(u.full_name, u.email));
        if (u.email) setUserEmail(u.email);
      } else {
        updateUserData();
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("userProfileUpdated", handleProfileUpdated);
    }

    // Cleanup subscription & event listeners
    return () => {
      unsubscribe();
      if (typeof window !== "undefined") {
        window.removeEventListener("userProfileUpdated", handleProfileUpdated);
      }
    };
  }, [userRoutes, user, userPaths]);
  
  // Update role when user, userRoutes, or userPaths changes
  React.useEffect(() => {
    let roleName: string | null = null;
    
    // Priority 1: Check user_paths.user_roles from enhanced endpoint (most accurate)
    if (userPaths?.user_paths?.user_roles && Array.isArray(userPaths.user_paths.user_roles) && userPaths.user_paths.user_roles.length > 0) {
      roleName = userPaths.user_paths.user_roles[0]; // Get first role from array
    }
    // Priority 2: Check role_name from user object
    else if (user?.role_name) {
      roleName = user.role_name;
    }
    // Priority 3: Check roles array from userRoutes
    else if (userRoutes?.roles && Array.isArray(userRoutes.roles) && userRoutes.roles.length > 0) {
      const firstRole = userRoutes.roles[0];
      roleName = typeof firstRole === 'string' ? firstRole : (typeof firstRole === 'object' && firstRole !== null && 'role_name' in firstRole ? String((firstRole as { role_name?: string }).role_name) : String(firstRole));
    }
    // Priority 4: Check localStorage
    else {
      roleName = localStorage.getItem('role_name') || localStorage.getItem('roleName') || localStorage.getItem('userRoles') || null;
    }
    
    if (roleName) {
      setUserRole(roleName);
    }
  }, [userRoutes, user, userPaths]);

  function toggleDropdown(e: React.MouseEvent<HTMLButtonElement, MouseEvent>) {
    e.stopPropagation();
    setIsOpen((prev) => !prev);
  }

  function closeDropdown() {
    setIsOpen(false);
  }

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);

    try {
      // 1. Save chat session if exists
      const session_id = sessionStorage.getItem('chatbot_session_id') || '';
      let title = '';
      try {
        const messagesRaw = sessionStorage.getItem('chatbot_messages');
        if (messagesRaw) {
          const messages = JSON.parse(messagesRaw);
          const lastUserMsg = Array.isArray(messages)
            ? [...messages].reverse().find((msg) => msg.type === 'user' && msg.content)
            : null;
          if (lastUserMsg && lastUserMsg.content) {
            title = lastUserMsg.content.slice(0, 40);
          }
        }
      } catch {
        // Ignore errors
      }
      if (!title) {
        title = `Chat Session - ${new Date().toLocaleString()}`;
      }
      const userEmail = localStorage.getItem('userEmail') || '';
      const domain = getDomain(userEmail);

      if (session_id && title && domain) {
        // Fire and forget - don't block logout waiting for this to complete
        fetch(`${getBackendUrl()}/domain/${domain}/save-session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id, title }),
        }).catch(() => {
          // Failed to auto-save chat session
        });
      }

      // 2. Use AuthService for logout
      const authService = AuthService.getInstance();
      await authService.logout();
      
    } catch {
      // Force logout even if there's an error
      localStorage.clear();
      sessionStorage.clear();
      document.cookie = 'isAuthenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict; Secure';
      document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict; Secure';
      document.cookie = 'isAuthenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      window.location.href = '/login';
    } finally {
      setIsSigningOut(false);
    }
  };

  const formattedRole = formatRoleName(userRole) || userRole || "Administrator";

  return (
    <div className="relative">
      {/* Trigger Button */}
      <button
        type="button"
        id="user-profile-trigger"
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={toggleDropdown} 
        className={`dropdown-toggle flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-all duration-200 cursor-pointer select-none text-left ${
          isOpen
            ? "bg-gray-100/90 dark:bg-gray-800 border-blue-500/50 shadow-sm ring-2 ring-blue-500/10"
            : "bg-white/90 hover:bg-gray-50 dark:bg-gray-800/90 dark:hover:bg-gray-750 border-gray-200/90 dark:border-gray-700/80 hover:border-gray-300 dark:hover:border-gray-600 shadow-xs hover:shadow-sm"
        }`}
      >
        {/* Avatar with Live Status Dot */}
        <div className="relative shrink-0 flex items-center justify-center">
          <div className="w-8 h-8 rounded-lg overflow-hidden bg-gradient-to-tr from-gray-900 to-gray-800 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center border border-gray-200/60 dark:border-gray-700/60 shadow-xs">
            <Image
              className="object-contain rounded-lg p-0.5"
              width={32}
              height={32}
              src={"/images/icons/favicon.png"}
              alt="User"
            />
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-white dark:ring-gray-850"></span>
          </span>
        </div>

        {/* User Details */}
        <div className="flex flex-col items-start min-w-0 pr-0.5">
          <span className="font-semibold text-xs text-gray-900 dark:text-gray-100 truncate max-w-[130px]">
            {userName}
          </span>
          <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate max-w-[130px]">
            {formattedRole}
          </span>
        </div>

        {/* Animated Chevron */}
        <svg
          className={`w-4 h-4 transition-transform duration-200 shrink-0 ml-1.5 ${
            isOpen ? "rotate-180 text-blue-600 dark:text-blue-400" : "text-gray-400 dark:text-gray-500"
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Enterprise Dropdown Menu */}
      {isOpen && (
        <div
          data-dropdown
          role="menu"
          aria-orientation="vertical"
          aria-labelledby="user-profile-trigger"
          className="absolute right-0 top-full mt-2 w-[290px] sm:w-[310px] rounded-2xl border border-gray-200/90 dark:border-gray-750 bg-white/98 dark:bg-gray-900/98 backdrop-blur-xl shadow-2xl p-2 z-[100] transition-all transform origin-top-right animate-in fade-in-0 zoom-in-95 duration-150"
        >
          {/* Header Card with User Overview */}
          <div className="p-3 mb-1.5 rounded-xl bg-gradient-to-br from-gray-50 via-gray-50/80 to-blue-50/30 dark:from-gray-800/80 dark:via-gray-800/50 dark:to-blue-950/20 border border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-gradient-to-tr from-gray-900 to-gray-800 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center border border-gray-200/80 dark:border-gray-700/80 shadow-xs">
                  <Image
                    className="object-contain p-0.5 rounded-xl"
                    width={36}
                    height={36}
                    src={"/images/icons/favicon.png"}
                    alt="User"
                  />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-white dark:ring-gray-800"></span>
                </span>
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-bold text-sm text-gray-900 dark:text-white truncate">
                  {userName}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                  {userEmail || 'Active Administrator'}
                </span>
              </div>
            </div>

            {/* Role & Status Pill Bar */}
            <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-gray-200/50 dark:border-gray-700/50">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                <svg className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                {formattedRole}
              </span>

              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Active
              </span>
            </div>
          </div>

          {/* Quick Actions List */}
          <div className="space-y-0.5">
            <Link
              href="/settings"
              role="menuitem"
              onClick={closeDropdown}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-gray-800/80 transition-all duration-150 group"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:bg-blue-100 dark:group-hover:bg-blue-900/60 transition-colors shrink-0">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-semibold text-xs text-gray-900 dark:text-gray-100">Profile Settings</span>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">Account & security</span>
              </div>
              <svg className="w-4 h-4 text-gray-400 dark:text-gray-500 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>

            <Link
              href="/settings"
              role="menuitem"
              onClick={closeDropdown}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-gray-800/80 transition-all duration-150 group"
            >
              <div className="w-8 h-8 rounded-lg bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)] flex items-center justify-center shrink-0">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
                  />
                </svg>
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-semibold text-xs text-gray-900 dark:text-gray-100">Preferences</span>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">Appearance & inbox</span>
              </div>
              <svg className="w-4 h-4 text-gray-400 dark:text-gray-500 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>

            <Link
              href="/help"
              role="menuitem"
              onClick={closeDropdown}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-gray-800/80 transition-all duration-150 group"
            >
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:bg-purple-100 dark:group-hover:bg-purple-900/60 transition-colors shrink-0">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-semibold text-xs text-gray-900 dark:text-gray-100">Help & Support</span>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">Docs & assistance</span>
              </div>
              <svg className="w-4 h-4 text-gray-400 dark:text-gray-500 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          {/* Divider */}
          <div className="h-px my-1.5 bg-gray-100 dark:bg-gray-800/90" />

          {/* Enterprise Sign Out Action */}
          <button
            type="button"
            role="menuitem"
            disabled={isSigningOut}
            onClick={(e) => {
              e.preventDefault();
              handleSignOut();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/30 transition-all duration-150 group cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:bg-rose-100 dark:group-hover:bg-rose-900/60 transition-colors shrink-0">
              {isSigningOut ? (
                <div className="w-4 h-4 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                  />
                </svg>
              )}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-semibold text-xs text-rose-600 dark:text-rose-400">
                {isSigningOut ? "Signing out..." : "Sign Out"}
              </span>
              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                End current active session
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
