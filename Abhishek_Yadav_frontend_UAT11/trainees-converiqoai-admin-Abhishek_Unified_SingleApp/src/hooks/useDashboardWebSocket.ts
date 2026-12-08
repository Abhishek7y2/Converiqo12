import { useState, useEffect, useRef, useCallback } from 'react';
import { getBackendUrl } from '@/config/urls';

export interface DashboardState {
    widgets: Record<string, unknown[]>; // { "widget_id": [data] }
    filters: Record<string, unknown>;
    isConnected: boolean;
    error: string | null;
}

export const useDashboardWebSocket = (sessionId: string | undefined) => {
    const [dashboardState, setDashboardState] = useState<DashboardState>({
        widgets: {},
        filters: {},
        isConnected: false,
        error: null
    });

    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeout = useRef<NodeJS.Timeout | undefined>(undefined);

    const connect = useCallback(() => {
        if (!sessionId) return;

        // Prevent multiple connections
        if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) {
            return;
        }

        const baseUrl = getBackendUrl();
        const wsProtocol = baseUrl.startsWith('https') ? 'wss' : 'ws';
        const wsUrl = `${baseUrl.replace(/^https?:\/\//, `${wsProtocol}://`)}/api/v1/agent/dashboard/ws/${sessionId}`;

        try {
            console.log(`Attempting WS connection to ${wsUrl}`);
            const ws = new WebSocket(wsUrl);

            ws.onopen = () => {
                console.log(`Dashboard WS Connected: ${sessionId}`);
                setDashboardState(prev => ({ ...prev, isConnected: true, error: null }));
                // Clear any pending reconnects
                if (reconnectTimeout.current) {
                    clearTimeout(reconnectTimeout.current);
                    reconnectTimeout.current = undefined;
                }
            };

            ws.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);

                    if (message.type === 'dashboard_init' || message.type === 'dashboard_update') {
                        setDashboardState(prev => ({
                            ...prev,
                            widgets: message.widgets || {},
                            filters: message.filters || {}
                        }));
                    } else if (message.type === 'error') {
                        console.error("Dashboard WS Error Message:", message.message);
                    }
                } catch (e) {
                    console.error("Failed to parse WS message", e);
                }
            };

            ws.onclose = (event) => {
                console.log(`Dashboard WS Disconnected (Code: ${event.code})`);
                setDashboardState(prev => ({ ...prev, isConnected: false }));
                wsRef.current = null;

                // Only reconnect if not intentionally closed (component unmount handles that)
                if (!reconnectTimeout.current) {
                    reconnectTimeout.current = setTimeout(connect, 3000);
                }
            };

            ws.onerror = (err) => {
                // WS errors are often empty objects in JS event, so we log what we can
                console.error("Dashboard WS Error Event:", err);
                setDashboardState(prev => ({ ...prev, error: "Connection Error" }));
            };

            wsRef.current = ws;

        } catch (e) {
            console.error("WS Connection Creation Failed:", e);
        }
    }, [sessionId]);

    useEffect(() => {
        connect();

        return () => {
            // Cleanup on unmount
            if (reconnectTimeout.current) {
                clearTimeout(reconnectTimeout.current);
                reconnectTimeout.current = undefined;
            }
            if (wsRef.current) {
                // Remove listeners to prevent state updates on unmounted component
                wsRef.current.onopen = null;
                wsRef.current.onmessage = null;
                wsRef.current.onclose = null;
                wsRef.current.onerror = null;
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [connect]);

    const updateFilters = useCallback((newFilters: Record<string, unknown>) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
                type: "filter_update",
                filters: newFilters
            }));
            // Optimistic update could happen here, but we'll wait for server for truth
        } else {
            console.warn("WS not connected, cannot send filters");
        }
    }, []);

    return {
        ...dashboardState,
        updateFilters
    };
};
