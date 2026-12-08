"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  crmRealtimeClient,
  CrmConnectionStatus,
  CrmEventHandler,
  CrmRealtimePayload,
} from "@/services/crmRealtimeClient";

interface CrmRealtimeContextValue {
  status: CrmConnectionStatus;
  lastSyncedAt: string | null;
  reconnect: () => void;
}

const CrmRealtimeContext = createContext<CrmRealtimeContextValue>({
  status: "disconnected",
  lastSyncedAt: null,
  reconnect: () => {},
});

export function CrmRealtimeProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<CrmConnectionStatus>(crmRealtimeClient.getStatus());
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    crmRealtimeClient.getLastSyncedAt()
  );

  useEffect(() => {
    const unsub = crmRealtimeClient.onStatusChange((nextStatus, syncedAt) => {
      setStatus(nextStatus);
      setLastSyncedAt(syncedAt);
    });

    const tenantKey =
      typeof window !== "undefined"
        ? window.localStorage.getItem("activeTenantId") ||
          window.localStorage.getItem("tenantId") ||
          undefined
        : undefined;

    void crmRealtimeClient.connect(tenantKey);

    const onVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        crmRealtimeClient.triggerReconcile("tab_visible");
        if (
          crmRealtimeClient.getStatus() === "disconnected" ||
          crmRealtimeClient.getStatus() === "error"
        ) {
          void crmRealtimeClient.connect(tenantKey);
        }
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      unsub();
      crmRealtimeClient.disconnect();
    };
  }, []);

  const reconnect = () => {
    void crmRealtimeClient.connect();
  };

  return (
    <CrmRealtimeContext.Provider value={{ status, lastSyncedAt, reconnect }}>
      <div className="flex items-center justify-end gap-2 pb-2 text-[11px] text-gray-500 dark:text-gray-400">
        <span
          className={`inline-block w-2 h-2 rounded-full ${
            status === "connected"
              ? "bg-emerald-500"
              : status === "reconnecting" || status === "connecting"
                ? "bg-amber-500 animate-pulse"
                : "bg-gray-400"
          }`}
        />
        <span className="font-medium">
          {status === "connected"
            ? "Live Sync"
            : status === "reconnecting"
              ? "Reconnecting..."
              : status === "connecting"
                ? "Connecting..."
                : "Offline"}
        </span>
        {lastSyncedAt && (
          <span className="text-gray-400">
            • Synced {new Date(lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </span>
        )}
        {(status === "disconnected" || status === "error") && (
          <button
            type="button"
            onClick={reconnect}
            className="text-[#137BFF] hover:underline font-semibold"
          >
            Reconnect
          </button>
        )}
      </div>
      {children}
    </CrmRealtimeContext.Provider>
  );
}

export function useCrmRealtimeStatus() {
  return useContext(CrmRealtimeContext);
}

export function useCrmRealtimeEvent(
  events: string[],
  handler: CrmEventHandler
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  const eventsKey = events.join("|");

  useEffect(() => {
    if (!eventsKey) return;
    const list = eventsKey.split("|");
    const unsub = crmRealtimeClient.subscribe(list, (payload: CrmRealtimePayload) => {
      handlerRef.current(payload);
    });
    const unsubReconcile = crmRealtimeClient.onReconcileRequested((reason) => {
      handlerRef.current({
        eventId: `reconcile-${Date.now()}`,
        event: reason,
        version: 1,
        tenantId: "",
        entityId: "",
        entityType: "dashboard",
        timestamp: new Date().toISOString(),
        data: { reconcile: true, reason },
      });
    });
    return () => {
      unsub();
      unsubReconcile();
    };
  }, [eventsKey]);
}
