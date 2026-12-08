"use client";

import React, { useState, useEffect, useCallback } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { History } from "lucide-react";

export interface HistoryRecord {
  id: string;
  eventType: string;
  description: string;
  createdAt: string;
  actorName: string;
}

interface ContactHistoryTabProps {
  contactId: string;
  contact: CrmContactRecord;
}

export default function ContactHistoryTab({
  contactId,
  contact,
}: ContactHistoryTabProps) {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [contactRes, journeyRes] = await Promise.all([
        apiClient.get(`/api/v1/contacts/${encodeURIComponent(contactId)}`),
        apiClient
          .get(`/api/v1/journey/CONTACT/${encodeURIComponent(contactId)}`)
          .catch(() => ({ data: { events: [] } })),
      ]);

      const cData = contactRes.data?.contact || contactRes.data?.data || contactRes.data;
      const acts = Array.isArray(cData?.activities) ? cData.activities : [];
      const jEvents = Array.isArray(journeyRes.data?.events)
        ? journeyRes.data.events
        : Array.isArray(journeyRes.data?.data)
          ? journeyRes.data.data
          : [];

      const combined: HistoryRecord[] = [...acts, ...jEvents]
        .map((item: any) => ({
          id: String(item.id || `${item.eventType}-${item.createdAt}`),
          eventType: item.eventType || "ACTIVITY",
          description: item.description || item.newState || "Contact updated",
          createdAt: item.createdAt || new Date().toISOString(),
          actorName: item.actorName || contact.assignee || "System",
        }))
        .sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

      setRecords(combined);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load contact history");
    } finally {
      setLoading(false);
    }
  }, [contactId, contact.assignee]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="w-full pt-4 space-y-4">
      <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200">
        Contact History ({records.length})
      </h4>

      {error && (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchHistory()}
            className="underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">Loading contact history...</div>
      ) : records.length === 0 ? (
        <div className="py-12 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-lg">
          No recorded history events for this contact yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-start justify-between gap-4 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <History className="w-4 h-4 text-[#137BFF] mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-gray-800 dark:text-gray-100">
                    {rec.eventType}
                  </div>
                  <div className="text-gray-600 dark:text-gray-300">{rec.description}</div>
                  <div className="text-[11px] text-gray-400 mt-0.5">By {rec.actorName}</div>
                </div>
              </div>
              <div className="text-[11px] text-gray-500 whitespace-nowrap">
                {new Date(rec.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
