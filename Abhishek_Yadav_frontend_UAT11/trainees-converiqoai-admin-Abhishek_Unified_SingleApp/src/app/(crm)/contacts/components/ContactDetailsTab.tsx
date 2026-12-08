"use client";

import React, { useState, useEffect } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { Pencil, Check, X } from "lucide-react";

interface ContactDetailsTabProps {
  contactId: string;
  contact: CrmContactRecord;
  onNotify?: (msg: string) => void;
}

export default function ContactDetailsTab({
  contactId,
  contact,
  onNotify,
}: ContactDetailsTabProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = ((contact as any).metadata || {}) as Record<string, string>;
  const [details, setDetails] = useState({
    jobTitle: (contact as any).jobTitle || contact.role || "",
    department: contact.department || "",
    source: (contact as any).source || "",
    notes: (contact as any).notes || "",
    projectName: meta.projectName || "",
    policyDetails: meta.policyDetails || "",
  });

  const [formData, setFormData] = useState({ ...details });

  useEffect(() => {
    const m = ((contact as any).metadata || {}) as Record<string, string>;
    const next = {
      jobTitle: (contact as any).jobTitle || contact.role || "",
      department: contact.department || "",
      source: (contact as any).source || "",
      notes: (contact as any).notes || "",
      projectName: m.projectName || "",
      policyDetails: m.policyDetails || "",
    };
    setDetails(next);
    setFormData(next);
  }, [contact]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, {
        role: formData.jobTitle || undefined,
        department: formData.department || undefined,
        notes: formData.notes || undefined,
        metadata: {
          ...((contact as any).metadata || {}),
          projectName: formData.projectName,
          policyDetails: formData.policyDetails,
          source: formData.source,
        },
      });
      setDetails({ ...formData });
      setIsEditing(false);
      onNotify?.("Contact details saved.");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save contact details";
      setError(msg);
      onNotify?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({ ...details });
    setError(null);
    setIsEditing(false);
  };

  return (
    <div className="w-full space-y-4 pt-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200">
          Contact Details & Attributes
        </h3>
        {!isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="h-7 px-3 rounded-[4px] border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 inline-flex items-center gap-1.5"
          >
            <Pencil className="w-3 h-3" />
            <span>Edit</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-7 px-3 rounded-[4px] bg-[#137BFF] text-white text-xs font-semibold hover:bg-blue-600 inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : "Save"}</span>
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="h-7 px-3 rounded-[4px] border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-lg p-4">
        {[
          { key: "jobTitle", label: "Role / Job Title" },
          { key: "department", label: "Department" },
          { key: "projectName", label: "Project Name" },
          { key: "policyDetails", label: "Policy / Account Tier" },
          { key: "source", label: "Lead Source" },
          { key: "notes", label: "Notes" },
        ].map(({ key, label }) => {
          const val = formData[key as keyof typeof formData];
          return (
            <div key={key} className="space-y-1">
              <label className="text-[11px] font-medium text-gray-500">{label}</label>
              {isEditing ? (
                <input
                  type="text"
                  value={val}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="w-full h-8 px-2.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-800 dark:text-gray-100"
                />
              ) : (
                <div className="text-xs font-medium text-gray-800 dark:text-gray-100">
                  {details[key as keyof typeof details] || "—"}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
