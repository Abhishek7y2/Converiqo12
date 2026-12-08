"use client";

import React, { useState, useEffect } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { Upload, FileText, Trash2, X } from "lucide-react";

export interface DocumentItem {
  id: string;
  name: string;
  type: string;
  uploadedAt: string;
}

interface DocumentsTabProps {
  contactId: string;
  contact: CrmContactRecord;
  onNotify?: (msg: string) => void;
}

export default function DocumentsTab({
  contactId,
  contact,
  onNotify,
}: DocumentsTabProps) {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadName, setUploadName] = useState("");
  const [uploadType, setUploadType] = useState("Document");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const metaDocs = (contact as any)?.metadata?.documents;
    setDocuments(Array.isArray(metaDocs) ? metaDocs : []);
  }, [contact]);

  const persistDocuments = async (next: DocumentItem[], successMsg: string) => {
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, {
        metadata: {
          ...((contact as any).metadata || {}),
          documents: next,
        },
      });
      setDocuments(next);
      onNotify?.(successMsg);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to update documents";
      setError(msg);
      onNotify?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadName.trim()) return;
    const newDoc: DocumentItem = {
      id: "doc-" + Date.now(),
      name: uploadName.trim(),
      type: uploadType,
      uploadedAt: new Date().toISOString(),
    };
    await persistDocuments([newDoc, ...documents], "Document reference saved.");
    setUploadName("");
    setIsUploadModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    await persistDocuments(
      documents.filter((d) => d.id !== id),
      "Document reference removed."
    );
  };

  return (
    <div className="w-full pt-4 pb-12 space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
        <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200">
          Documents ({documents.length})
        </h4>
        <button
          type="button"
          onClick={() => setIsUploadModalOpen(true)}
          className="h-8 px-3 rounded bg-[#137BFF] text-white text-xs font-semibold hover:bg-blue-600 inline-flex items-center gap-1"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Add Document</span>
        </button>
      </div>

      {error && (
        <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {documents.length === 0 ? (
        <div className="min-h-[220px] flex flex-col items-center justify-center text-center space-y-3 border border-dashed border-gray-200 rounded-lg">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            No Documents Available
          </h3>
          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="h-8 px-4 rounded-[4px] bg-[#137BFF] hover:bg-blue-600 text-white font-semibold text-xs inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Add Document</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="p-3 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[#137BFF]" />
                <div>
                  <div className="font-semibold text-gray-800 dark:text-gray-100">{doc.name}</div>
                  <div className="text-gray-500">
                    {doc.type} • {new Date(doc.uploadedAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDelete(doc.id)}
                className="text-gray-400 hover:text-red-600 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {isUploadModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleUpload(e)}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-lg p-5 space-y-3 shadow-xl border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">Add Document Reference</h4>
              <button type="button" onClick={() => setIsUploadModalOpen(false)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Document Name or URL *"
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <input
              type="text"
              placeholder="Document Type (e.g. KYC, Contract)"
              value={uploadType}
              onChange={(e) => setUploadType(e.target.value)}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="px-3 py-1.5 rounded border text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 rounded bg-[#137BFF] text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
