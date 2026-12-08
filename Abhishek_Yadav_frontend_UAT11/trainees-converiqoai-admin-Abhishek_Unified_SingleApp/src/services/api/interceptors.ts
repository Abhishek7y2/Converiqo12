import { AxiosInstance, AxiosError } from "axios";
import { resolveApiBaseUrl } from "./api-client";
import {
  isOfflineDevMode,
  isNetworkError,
  isReadOnlyMethod,
  BackendUnavailableError,
} from "./offlineHandler";

let isAuthenticating = false;
let authPromise: Promise<string | null> | null = null;

function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    const decoded = JSON.parse(jsonPayload);
    if (!decoded.exp) return false;
    // Buffer by 30 seconds to refresh proactively
    return decoded.exp * 1000 <= Date.now() + 30000;
  } catch {
    return true;
  }
}

export async function getOrInitAuthToken(forceRefresh = false): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const existing = localStorage.getItem("access_token");
  if (existing && !forceRefresh && !isTokenExpired(existing)) {
    return existing;
  }

  if (isAuthenticating && authPromise) {
    return authPromise;
  }

  isAuthenticating = true;
  authPromise = (async () => {
    try {
      const refreshToken =
        typeof window !== "undefined" ? localStorage.getItem("refresh_token") : null;
      if (!refreshToken) {
        return null;
      }
      const res = await fetch(`${resolveApiBaseUrl()}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (res.ok) {
        const data = await res.json();
        const token = data.access_token || data.accessToken || data.data?.token || data.data?.accessToken;
        const newRefresh = data.refresh_token || data.refreshToken || data.data?.refreshToken;
        if (token) {
          localStorage.setItem("access_token", token);
          if (newRefresh) {
            localStorage.setItem("refresh_token", newRefresh);
          }
          const tenantId = data.tenant_id || data.tenant?.id;
          if (tenantId) {
            localStorage.setItem("tenant_id", tenantId);
          }
          return token;
        }
      }
    } catch (err) {
      console.warn("[AuthInterceptor] Token refresh failed:", err);
    } finally {
      isAuthenticating = false;
      authPromise = null;
    }
    return null;
  })();

  return authPromise;
}

export function setupInterceptors(client: AxiosInstance) {
  client.interceptors.request.use(
    async (config) => {
      // Attach auth token and tenant header if available
      if (typeof window !== "undefined") {
        let token = localStorage.getItem("access_token");
        if (token && isTokenExpired(token)) {
          token = await getOrInitAuthToken(true);
        }
        if (token && config.headers && !config.headers.Authorization) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        const storedTenantId = localStorage.getItem("tenant_id");
        if (storedTenantId && config.headers && !config.headers["X-Tenant-ID"] && !config.headers["x-tenant-id"]) {
          config.headers["x-tenant-id"] = storedTenantId;
        }
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as any;

      // Auto-recovery for 401 Unauthorized (expired or invalid token)
      if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
        originalRequest._retry = true;
        if (typeof window !== "undefined") {
          localStorage.removeItem("access_token");
        }
        const freshToken = await getOrInitAuthToken(true);
        if (freshToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${freshToken}`;
          const storedTenantId =
            typeof window !== "undefined" ? localStorage.getItem("tenant_id") : null;
          if (storedTenantId) {
            originalRequest.headers["x-tenant-id"] = storedTenantId;
          }
          return client(originalRequest);
        } else if (typeof window !== "undefined") {
          localStorage.removeItem("refresh_token");
          localStorage.removeItem("converiqo_demo_session");
          sessionStorage.removeItem("converiqo_demo_session");
          if (!window.location.pathname.startsWith("/login")) {
            window.location.href = "/login";
          }
        }
      }

      // 1. If the server responded with an HTTP status code (400, 401, 403, 404, 500),
      // NEVER hide it and NEVER convert it to a mock response.
      if (error.response) {
        return Promise.reject(error);
      }

      // 2. Pure network error (backend offline / connection refused)
      if (isNetworkError(error)) {
        const method = error.config?.method;

        // In development/demo mode, provide safe fallback only for read-only GET requests
        if (isOfflineDevMode() && isReadOnlyMethod(method)) {
          const url = error.config?.url || "";
          
          // Provide appropriate structured empty/mock data for known read endpoints
          if (url.includes("/contacts")) {
            return Promise.resolve({
              data: [],
              status: 200,
              statusText: "OK (Offline Dev Mode)",
              headers: {},
              config: error.config || ({} as any),
            });
          }
        }

        // Never fake success for mutations or when outside dev mode
        return Promise.reject(
          new BackendUnavailableError(
            `Backend service is offline at ${error.config?.baseURL || "localhost:8000"}. Action cannot be completed.`
          )
        );
      }

      return Promise.reject(error);
    }
  );
}
