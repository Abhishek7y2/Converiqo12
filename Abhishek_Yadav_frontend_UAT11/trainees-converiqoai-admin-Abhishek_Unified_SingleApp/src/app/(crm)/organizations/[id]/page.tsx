"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import apiClient from "@/services/api/api-client";
import {
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  Users,
  ExternalLink,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";

interface OrganizationRecord {
  id: string;
  name: string;
  industry?: string;
  category?: string;
  onboardedOn?: string;
  accountOwner?: string;
  employeeCount?: number | string;
  gstin?: string;
  taxNumber?: string;
  hqAddress?: string;
  email?: string;
  phone?: string;
  website?: string;
  city?: string;
  state?: string;
  country?: string;
  status?: string;
  totalRevenue?: number;
}

export default function OrganizationDetailPage() {
  const params = useParams();
  const orgId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);

  const [org, setOrg] = useState<OrganizationRecord | null>(null);
  const [liveContacts, setLiveContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrganization = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const [orgRes, contactsRes] = await Promise.all([
        apiClient.get(`/api/v1/organizations/${encodeURIComponent(orgId)}`),
        apiClient.get(`/api/v1/contacts?organizationId=${encodeURIComponent(orgId)}&limit=50`),
      ]);
      const d = orgRes.data?.data || orgRes.data?.organization || orgRes.data;
      if (!d || !d.id) {
        throw new Error("Organization not found");
      }
      setOrg({
        id: d.id,
        name: d.name || "Unnamed Organization",
        industry: d.industry || "",
        category: d.category || d.industry || "",
        onboardedOn: d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "",
        accountOwner: d.accountOwner || d.assignedUser?.name || "Unassigned",
        employeeCount: d.employeeCount ?? "",
        gstin: d.gstin || "",
        taxNumber: d.taxNumber || "",
        hqAddress: d.hqAddress || d.address || [d.city, d.state, d.country].filter(Boolean).join(", "),
        email: d.email || "",
        phone: d.phone || "",
        website: d.website || "",
        city: d.city || "",
        state: d.state || "",
        country: d.country || "India",
        status: d.status || "Active",
        totalRevenue: typeof d.totalRevenue === "number" ? d.totalRevenue : 0,
      });
      const cList = contactsRes.data?.data?.items || contactsRes.data?.contacts || contactsRes.data?.data || [];
      setLiveContacts(Array.isArray(cList) ? cList : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load organization");
      setOrg(null);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void loadOrganization();
  }, [loadOrganization]);

  const linkedContacts = useMemo(() => {
    if (!org) return [];
    return liveContacts.filter(
      (c: any) =>
        c.organizationId === org.id ||
        String(c.accountName || c.organization?.name || "").toLowerCase() ===
          org.name.toLowerCase()
    );
  }, [liveContacts, org]);

  if (loading) {
    return (
      <div className="w-full min-h-[320px] flex items-center justify-center text-sm text-gray-500">
        Loading organization...
      </div>
    );
  }

  if (error || !org) {
    return (
      <div className="w-full min-h-[320px] flex flex-col items-center justify-center gap-3 p-6">
        <div className="text-sm font-semibold text-red-600">
          {error || "Organization not found"}
        </div>
        <button
          type="button"
          onClick={() => void loadOrganization()}
          className="px-4 py-2 rounded bg-[#137BFF] text-white text-xs font-semibold hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-3 pb-8">
      {/* Top CRM Ribbon Navigation */}
      <CrmSectionTabs activeTab="organizations" />

      {/* Back button */}
      <div className="flex items-center justify-between">
        <Link
          href="/organisation"
          className="h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>&lt; Back to Organizations</span>
        </Link>
      </div>

      {/* Header Banner */}
      <div className="rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] shadow-[var(--ui-shadow-card)] p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-12 w-12 rounded-[var(--radius-md,4px)] bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-lg shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-gray-900 dark:text-white m-0">
                  {org.name}
                </h1>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {org.status}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 font-medium">
                  {org.industry} · {org.category}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 m-0">
                Onboarded: <span className="font-semibold text-gray-700 dark:text-gray-300">{org.onboardedOn}</span>
                {" · Account Owner: "}
                <span className="font-semibold text-[#0B5FD3]">{org.accountOwner}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 p-2 rounded bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 text-xs">
              <a href={`mailto:${org.email}`} className="flex items-center gap-1 text-gray-700 dark:text-gray-300 hover:text-[#0B5FD3]">
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                <span>{org.email}</span>
              </a>
              <span className="text-gray-300">|</span>
              <a href={`tel:${org.phone}`} className="flex items-center gap-1 font-mono text-gray-700 dark:text-gray-300 hover:text-[#0B5FD3]">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{org.phone}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left Card: Account Overview */}
        <div className="lg:col-span-4 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] shadow-[var(--ui-shadow-card)] p-3.5 space-y-2.5 text-xs">
          <h3 className="font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b pb-2 m-0">
            Account Specifications
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-500">Employee Count</span>
              <strong className="text-gray-800 dark:text-gray-200">{org.employeeCount}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Tax / GSTIN</span>
              <span className="font-mono text-gray-800 dark:text-gray-200">{org.gstin || org.taxNumber || "N/A"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Website</span>
              <a href={org.website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                <span>{org.website}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">HQ Address</span>
              <span className="text-gray-800 dark:text-gray-200 text-right max-w-[200px]">
                {org.hqAddress || "N/A"}, {org.city} ({org.state})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Country</span>
              <span className="text-gray-800 dark:text-gray-200">{org.country || "India"}</span>
            </div>
          </div>
        </div>

        {/* Right Card: Linked Contacts Table */}
        <div className="lg:col-span-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] shadow-[var(--ui-shadow-card)] p-4 space-y-3">
          <div className="flex items-center justify-between border-b pb-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 m-0">
                Linked Contacts in {org.name} ({linkedContacts.length})
              </h3>
            </div>
            <Link
              href="/contacts"
              className="text-xs text-[#0B5FD3] font-semibold hover:underline"
            >
              + Add Contact
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 text-[10px] uppercase font-bold">
                <tr>
                  <th className="p-2">Name</th>
                  <th className="p-2">Role</th>
                  <th className="p-2">Phone</th>
                  <th className="p-2">Department</th>
                  <th className="p-2">Status</th>
                  <th className="p-2 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {linkedContacts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-6 text-gray-400">
                      No contacts currently linked to this organization.
                    </td>
                  </tr>
                ) : (
                  linkedContacts.map((contact) => (
                    <tr key={contact.id} className="hover:bg-gray-50/50">
                      <td className="p-2 font-bold text-gray-900 dark:text-white">
                        <Link href={`/contacts/${contact.id}`} className="hover:text-[#0B5FD3]">
                          {contact.name}
                        </Link>
                      </td>
                      <td className="p-2 text-gray-600">{contact.role}</td>
                      <td className="p-2 font-mono text-gray-500">{contact.phone}</td>
                      <td className="p-2 text-gray-600">{contact.department}</td>
                      <td className="p-2">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700">
                          {contact.status}
                        </span>
                      </td>
                      <td className="p-2 text-right">
                        <Link
                          href={`/contacts/${contact.id}`}
                          className="text-[#0B5FD3] hover:underline font-semibold"
                        >
                          View 360 &rarr;
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

