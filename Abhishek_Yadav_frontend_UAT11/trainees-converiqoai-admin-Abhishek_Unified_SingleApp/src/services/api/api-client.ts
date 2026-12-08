import axios from "axios";
import { setupInterceptors } from "./interceptors";

export function resolveApiBaseUrl(): string {
  if (typeof window !== "undefined" && window.location.hostname === "adminabhishek.converiqo.tech") {
    return "https://py-adminabhishek.converiqo.tech";
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
}

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: {
    "Content-Type": "application/json",
  },
});

setupInterceptors(apiClient);

export default apiClient;
