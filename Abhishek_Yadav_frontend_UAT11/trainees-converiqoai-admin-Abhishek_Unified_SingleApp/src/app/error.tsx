"use client";

import React, { useEffect } from "react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isChunkError = Boolean(
    error?.name === "ChunkLoadError" ||
      /loading chunk|failed to fetch dynamically imported module|loading css chunk/i.test(
        error?.message || ""
      )
  );

  useEffect(() => {
    console.error("ORBIT Application Error:", error);
    if (isChunkError && typeof window !== "undefined") {
      try {
        const lastReload = Number(sessionStorage.getItem("orbit_chunk_reload_at") || "0");
        if (Date.now() - lastReload > 10000) {
          sessionStorage.setItem("orbit_chunk_reload_at", String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }, [error, isChunkError]);

  const handleRetry = () => {
    if (isChunkError && typeof window !== "undefined") {
      window.location.reload();
      return;
    }
    reset();
  };

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#F3F3F3] dark:bg-[#08111F] p-4 text-center">
      <div className="max-w-md rounded-lg border border-red-200 bg-white p-6 shadow-lg dark:border-red-900/50 dark:bg-[#0E1C33]">
        <h2 className="text-lg font-bold text-red-600 dark:text-red-400">Something went wrong</h2>
        <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
          {error?.message || "An unexpected error occurred while rendering the page."}
        </p>
        <button
          onClick={handleRetry}
          className="mt-4 rounded bg-[#137BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

