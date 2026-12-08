"use client";

import React, { useEffect, useState } from "react";
import apiClient from "@/services/api/api-client";
import {
  Key,
  Shield,
  Plus,
  Trash2,
  Edit2,
  Eye,
  EyeOff,
  CheckCircle2,
  Lock,
  X,
  Copy,
  Check,
  Search,
  AlertCircle,
  FileCode,
} from "lucide-react";

export type CredentialType =
  | "Bearer Token"
  | "API Key"
  | "Basic Auth"
  | "OAuth2"
  | "Query Param"
  | "Headers Bundle";

export interface ToolCredentialItem {
  id: string;
  name: string;
  type: CredentialType;
  authHeaderFormat: string;
  createdDate: string;
  hasSecret: boolean;
  maskedToken: string;
  status: "Active" | "Configured";
}

const INITIAL_CREDENTIALS: ToolCredentialItem[] = [];

const CREDENTIAL_TYPES: {
  id: CredentialType;
  label: string;
  sub: string;
  description: string;
}[] = [
  {
    id: "Bearer Token",
    label: "Bearer Token",
    sub: "Authorization:",
    description: "Bearer <token>",
  },
  {
    id: "API Key",
    label: "API Key",
    sub: "Custom header",
    description: "or X-Api-Key",
  },
  {
    id: "Basic Auth",
    label: "Basic Auth",
    sub: "Authorization:",
    description: "Basic <base64>",
  },
  {
    id: "OAuth2",
    label: "OAuth2",
    sub: "Authorization:",
    description: "Bearer <oauth_token>",
  },
  {
    id: "Query Param",
    label: "Query Param",
    sub: "?api_key=",
    description: "<value>",
  },
  {
    id: "Headers Bundle",
    label: "Headers Bundle",
    sub: "Multiple custom",
    description: "headers",
  },
];

export default function ToolCredentialsPage() {
  const [credentials, setCredentials] = useState<ToolCredentialItem[]>(INITIAL_CREDENTIALS);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Drawer Form State
  const [newName, setNewName] = useState("");
  const [selectedType, setSelectedType] = useState<CredentialType>("Bearer Token");
  const [newToken, setNewToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/vault/credentials")
      .then((res) => {
        if (!mounted) return;
        const raw = res.data?.credentials || res.data?.data || res.data?.items || [];
        if (Array.isArray(raw)) {
          setCredentials(
            raw.map((c: any) => ({
              id: c.id,
              name: c.label || c.provider || "Credential",
              type: (c.metadata?.type || "API Key") as CredentialType,
              authHeaderFormat: `${c.provider || "API"}: ••••••••`,
              createdDate: c.createdAt
                ? new Date(c.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "2-digit",
                    year: "numeric",
                  })
                : "—",
              hasSecret: true,
              maskedToken: c.maskedKey || "••••••••",
              status: "Active",
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const filteredCredentials = credentials.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newToken.trim()) return;
    try {
      const res = await apiClient.post("/api/v1/vault/credentials", {
        provider: newName.trim().toUpperCase().replace(/\s+/g, "_"),
        label: newName.trim(),
        apiKey: newToken.trim(),
        metadata: { type: selectedType },
      });
      const saved = res.data?.credential || res.data?.data;
      const newCred: ToolCredentialItem = {
        id: saved?.id || `cred-${Date.now()}`,
        name: newName.trim(),
        type: selectedType,
        authHeaderFormat: `${selectedType}: ••••••••`,
        createdDate: new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        }),
        hasSecret: true,
        maskedToken: "••••••••",
        status: "Active",
      };
      setCredentials([newCred, ...credentials]);
      setIsDrawerOpen(false);
      setNewName("");
      setNewToken("");
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || "Failed to save credential.");
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to remove this tool credential?")) {
      try {
        await apiClient.delete(`/api/v1/vault/credentials/${encodeURIComponent(id)}`);
      } catch {
        // Ignore if local-only
      }
      setCredentials(credentials.filter((c) => c.id !== id));
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="w-full space-y-5 animate-in fade-in select-none">
      {/* Header Bar matching Screenshot 18_24_07 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tool Credentials
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Encrypted authorization keys, bearer tokens, and OAuth secrets for AI Tool Executions
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>+ New Credential</span>
        </button>
      </div>

      {/* Top Metric Badges matching Screenshot 18_24_07 */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
          <Shield className="h-3.5 w-3.5 text-blue-600" />
          <span>{credentials.length} credentials</span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>{credentials.filter((c) => c.hasSecret).length} with secrets</span>
        </div>
      </div>

      {/* Credentials Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filteredCredentials.map((cred) => (
          <div
            key={cred.id}
            className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs hover:shadow-md hover:border-blue-400/80 transition-all"
          >
            <div>
              {/* Card Top: Icon & Badge */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 ring-1 ring-purple-200/60 dark:ring-purple-800/80">
                  <Key className="h-5 w-5" />
                </div>

                <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  {cred.type}
                </span>
              </div>

              {/* Title & Date */}
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {cred.name}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                {cred.type.toUpperCase()} &bull; Added {cred.createdDate}
              </p>
            </div>

            {/* Card Footer: Secret Stored & Action Icons */}
            <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Secret stored
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCopy(cred.id, cred.maskedToken)}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                  title="Copy reference"
                >
                  {copiedId === cred.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cred.id)}
                  className="p-1 rounded text-slate-400 hover:text-red-600 transition-colors"
                  title="Remove credential"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Slide-over Drawer: + New Credential (matching Screenshot 18_24_19) */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-xs p-0 animate-in fade-in">
          <div className="h-full w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-6 shadow-2xl overflow-y-auto space-y-5 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-blue-600" />
                  New Credential
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Secrets are AES-256-GCM encrypted at rest and never returned in API responses.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateCredential} className="space-y-4">
              {/* Name Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Stripe Production Key"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Credential Type (6 Selectable Tiles matching Screenshot 18_24_19) */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                  Credential Type <span className="text-red-500">*</span>
                </label>

                <div className="grid grid-cols-3 gap-2.5">
                  {CREDENTIAL_TYPES.map((ct) => {
                    const isSelected = selectedType === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setSelectedType(ct.id)}
                        className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                        }`}
                      >
                        <Shield
                          className={`h-4 w-4 mb-1.5 ${
                            isSelected ? "text-blue-600" : "text-slate-400"
                          }`}
                        />
                        <span className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
                          {ct.label}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                          {ct.sub}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                          {ct.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10px] font-mono text-slate-500">
                  Sent as: Authorization: Bearer &lt;value&gt;
                </p>
              </div>

              {/* Token Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Token <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showToken ? "text" : "password"}
                    value={newToken}
                    onChange={(e) => setNewToken(e.target.value)}
                    placeholder="eyJhbGciOi..."
                    className="w-full h-9 pl-3 pr-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
                >
                  Create Credential
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
