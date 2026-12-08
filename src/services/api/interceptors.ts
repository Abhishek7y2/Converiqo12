import { AxiosInstance, AxiosError } from "axios";
import {
  isOfflineDevMode,
  isNetworkError,
  isReadOnlyMethod,
  BackendUnavailableError,
} from "./offlineHandler";

export function setupInterceptors(client: AxiosInstance) {
  client.interceptors.request.use(
    (config) => {
      // Attach auth token if available in client localStorage
      if (typeof window !== "undefined") {
        const token =
          localStorage.getItem("access_token") ||
          localStorage.getItem("ACCESS_TOKEN") ||
          localStorage.getItem("jwtToken") ||
          localStorage.getItem("token") ||
          localStorage.getItem("authToken");
        if (token && config.headers && !config.headers.Authorization) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        const tenantId = localStorage.getItem("tenant_id");
        if (tenantId && config.headers && !config.headers["x-tenant-id"]) {
          config.headers["x-tenant-id"] = tenantId;
        }
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  client.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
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
