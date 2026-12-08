"use client";

import React, { useEffect, useState } from "react";
import { apiClient } from "@/services/api/api-client";
import {
  Users,
  Bell,
  ChevronDown,
  SlidersHorizontal,
  Plus,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  X,
  ShieldCheck,
  FolderOpen,
  CheckCircle2,
  Lock,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";

export interface RoleRecord {
  id: string;
  name: string;
  description: string;
  dataScope: "ALL" | "SUBTREE" | "OWN";
  createdAt: string;
  updatedAt: string;
  status: boolean;
}

const INITIAL_ROLES: RoleRecord[] = [];

export default function RoleManagementPage() {
  const [roles, setRoles] = useState<RoleRecord[]>([]);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/roles")
      .then((res) => {
        if (!mounted || !Array.isArray(res.data?.items)) return;
        setRoles(
          res.data.items.map((r: any) => ({
            id: r.id,
            name: r.name,
            description: r.description || "-",
            dataScope: "ALL",
            createdAt: r.createdAt ? new Date(r.createdAt).toLocaleString() : "-",
            updatedAt: r.updatedAt ? new Date(r.updatedAt).toLocaleString() : "-",
            status: true,
          }))
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [isAddRoleModalOpen, setIsAddRoleModalOpen] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // New role form state
  const [roleName, setRoleName] = useState("");
  const [description, setDescription] = useState("");
  const [dataScope, setDataScope] = useState("Subtree");
  const [copyPermissionFrom, setCopyPermissionFrom] = useState("Maintainer");
  const [referenceRole, setReferenceRole] = useState("");
  const [placement, setPlacement] = useState("");

  const handleToggleStatus = (id: string) => {
    setRoles((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: !r.status } : r))
    );
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) return;

    try {
      const res = await apiClient.post("/api/v1/admin/roles", {
        name: roleName.trim(),
        description: description.trim() || "-",
        dataScope: (dataScope.toUpperCase() as "ALL" | "SUBTREE" | "OWN") || "SUBTREE",
      });
      const created = res.data?.data || res.data;
      const newRole: RoleRecord = {
        id: created?.id || `role-${Date.now()}`,
        name: created?.name || roleName,
        description: created?.description || description.trim() || "-",
        dataScope: created?.dataScope || (dataScope.toUpperCase() as "ALL" | "SUBTREE" | "OWN") || "SUBTREE",
        createdAt: new Date().toLocaleDateString("en-GB") + " , 12:00 PM",
        updatedAt: "-",
        status: true,
      };
      setRoles([newRole, ...roles]);
      setIsAddRoleModalOpen(false);
      setRoleName("");
      setDescription("");
    } catch (err) {
      console.error("Failed to create role:", err);
    }
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-12">
      {/* Top Universal CRM Ribbon */}
      <CrmSectionTabs activeTab="Settings" />

      {/* Top Global Control Header matching Screenshot 19_05_47 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] px-4 py-2 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold tracking-tight text-[#071A3B] dark:text-white">
            Role Management
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF] font-medium border border-blue-200 dark:border-blue-900">
            RBAC & Hierarchies
          </span>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2.5">
          {/* Active status pill */}
          <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Active</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </div>

          {/* Enterprise Inbound pill */}
          <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
            <Users className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>Enterprise Inbound</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </div>

          {/* Bell with notification */}
          <div className="relative w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300">
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#E11D48] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
              1
            </span>
          </div>

          {/* Career Counse... dropdown */}
          <div className="h-8 px-3 rounded-[6px] bg-white dark:bg-[#13243F] border border-[#cbd5e1] dark:border-[#22365A] flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-200 shadow-2xs cursor-pointer hover:border-blue-400">
            <FolderOpen className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>Career Counse...</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Action Row: View + Create New Button */}
      <div className="flex items-center justify-end gap-2.5">
        <button
          type="button"
          className="h-9 px-3.5 rounded-[6px] border border-[#e2e8f0] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-2 hover:bg-gray-50 shadow-2xs"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
          <span>View</span>
        </button>

        <button
          type="button"
          onClick={() => setIsAddRoleModalOpen(true)}
          className="h-9 px-4 rounded-[6px] bg-[#137BFF] hover:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
        >
          <span>Create New</span>
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Table Card matching Screenshot 19_05_47 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-700 dark:text-gray-300 border-collapse">
            <thead className="bg-[#f8fafc] dark:bg-[#13243F]/60 text-gray-500 dark:text-gray-400 uppercase text-[11px] font-semibold tracking-wider border-b border-[#e2e8f0] dark:border-[#22365A]">
              <tr>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>ROLE NAME</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>DESCRIPTION</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>DATA SCOPE</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>CREATED AT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>UPDATED AT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] dark:divide-[#22365A]">
              {roles.map((role) => (
                <tr
                  key={role.id}
                  className="hover:bg-gray-50/70 dark:hover:bg-[#13243F]/40 transition-colors"
                >
                  <td className="py-3.5 px-4 font-semibold text-gray-900 dark:text-white">
                    {role.name}
                  </td>
                  <td className="py-3.5 px-4 text-gray-600 dark:text-gray-400">
                    {role.description}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-gray-800 dark:text-gray-200">
                    {role.dataScope}
                  </td>
                  <td className="py-3.5 px-4 text-gray-600 dark:text-gray-400">
                    {role.createdAt}
                  </td>
                  <td className="py-3.5 px-4 text-gray-600 dark:text-gray-400">
                    {role.updatedAt}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(role.id)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          role.status ? "bg-[#137BFF]" : "bg-gray-300 dark:bg-gray-600"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            role.status ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                      <span
                        className={`text-xs font-semibold ${
                          role.status ? "text-emerald-500" : "text-gray-400"
                        }`}
                      >
                        {role.status ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center relative">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMenuId(activeMenuId === role.id ? null : role.id)
                      }
                      className="p-1 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {activeMenuId === role.id && (
                      <div className="absolute right-4 top-10 w-32 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[6px] shadow-lg py-1 z-20 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(null)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        >
                          Edit Role
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(null)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        >
                          Permissions
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRoles(roles.filter((r) => r.id !== role.id));
                            setActiveMenuId(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-600 font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination matching Screenshot 19_05_47 */}
        <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <div>Count: {roles.length}</div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <div className="border border-[#e2e8f0] dark:border-[#22365A] rounded px-2 py-1 flex items-center gap-1 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300">
                <span>20</span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </div>
            </div>

            <div>Page 1 of 1</div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Role Modal matching Screenshot 19_06_18 */}
      {isAddRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[12px] shadow-2xl w-full max-w-[460px] overflow-hidden border border-[#e2e8f0] dark:border-[#22365A]">
            {/* Modal Header */}
            <div className="px-5 py-4 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#22365A] bg-[#f8fafc]/50 dark:bg-[#13243F]/30">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-[#137BFF]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Add Role
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddRoleModalOpen(false)}
                className="w-6 h-6 rounded-full bg-[#137BFF] hover:bg-blue-600 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleCreateRole} className="p-5 space-y-3.5">
              {/* Role Name */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Role Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter role name"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
                />
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe the purpose of this role..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
                />
              </div>

              {/* Data Scope */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Data Scope <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-gray-800 dark:text-gray-200">
                    <div className="flex items-center gap-1.5">
                      <span>{dataScope}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <ChevronDown className="w-3.5 h-3.5" />
                      <X className="w-3.5 h-3.5 cursor-pointer hover:text-gray-600" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Copy Permission From */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Copy Permission From <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-gray-800 dark:text-gray-200">
                    <span>{copyPermissionFrom}</span>
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <ChevronDown className="w-3.5 h-3.5" />
                      <X className="w-3.5 h-3.5 cursor-pointer hover:text-gray-600" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Reference Role */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Reference Role <span className="text-red-500">*</span>
                </label>
                <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-gray-400 cursor-pointer">
                  <span>Select reference role</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                </div>
              </div>

              {/* Placement */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Placement <span className="text-red-500">*</span>
                </label>
                <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-gray-400 cursor-pointer">
                  <span>Select placement</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddRoleModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-[6px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-[#137BFF] hover:bg-blue-600 text-white rounded-[6px] shadow-sm transition-colors"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
