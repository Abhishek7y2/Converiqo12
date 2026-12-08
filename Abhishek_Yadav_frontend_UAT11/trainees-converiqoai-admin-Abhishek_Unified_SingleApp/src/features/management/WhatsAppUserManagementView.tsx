"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, Plus, Filter, MoreVertical, UserCheck, Shield } from "lucide-react";
import apiClient from "@/services/api/api-client";

interface WhatsAppUserRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  designation: string;
  phoneNumber: string;
  role: string;
  mappedNumbers: string[];
  mappedAudiences: string[];
  active: boolean;
}

export const WhatsAppUserManagementView: React.FC = () => {
  const [users, setUsers] = useState<WhatsAppUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);

  const loadCurrentUser = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get("/api/v1/admin/users");
      const items = Array.isArray(data?.items) ? data.items : [];
      setUsers(
        items.map((u: any) => ({
          id: u.id,
          userId: u.id,
          name: u.name || u.email || "Member",
          email: u.email || "",
          designation: u.isOwner ? "Workspace Owner" : "Team Member",
          phoneNumber: u.phone || "—",
          role: u.role || "Member",
          mappedNumbers: [],
          mappedAudiences: [],
          active: u.status === "Active",
        }))
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load team members."
      );
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);
  const [columnsVisibility, setColumnsVisibility] = useState<Record<string, boolean>>({
    userId: true,
    name: true,
    email: true,
    designation: true,
    phoneNumber: true,
    role: true,
    mappedNumbers: true,
    mappedAudiences: true,
    active: true,
    actions: true,
  });

  const toggleColumn = (key: string) => {
    setColumnsVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleActive = (id: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, active: !u.active } : u))
    );
  };

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Search and Action Bar (32px controls, 4px radius) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 rounded-[4px] text-gray-800 dark:text-gray-100 shadow-2xs focus:outline-none focus:border-[#008069]"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/whatsapp/user-management/create"
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add User</span>
          </Link>

          {/* Columns Visibility Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowColumnsMenu(!showColumnsMenu)}
              className="h-8 px-3 bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Filter className="w-3.5 h-3.5 text-gray-400" />
              <span>Columns</span>
            </button>

            {showColumnsMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#071A3B] rounded-[4px] shadow-xl border border-gray-200 dark:border-gray-800 p-3 z-30 space-y-1.5">
                <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-2 pb-1 border-b border-gray-100 dark:border-gray-800">
                  Columns Visibility
                </div>
                {[
                  { key: "userId", label: "User ID" },
                  { key: "name", label: "Name" },
                  { key: "email", label: "Email" },
                  { key: "designation", label: "Designation" },
                  { key: "phoneNumber", label: "Phone Number" },
                  { key: "role", label: "Role" },
                  { key: "mappedNumbers", label: "Mapped Numbers" },
                  { key: "mappedAudiences", label: "Mapped Audiences" },
                  { key: "active", label: "Active" },
                  { key: "actions", label: "Actions" },
                ].map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-2.5 px-2 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800/60 rounded-[4px] cursor-pointer text-xs text-gray-700 dark:text-gray-300"
                  >
                    <input
                      type="checkbox"
                      checked={columnsVisibility[col.key]}
                      onChange={() => toggleColumn(col.key)}
                      className="rounded-[2px] text-[#008069] focus:ring-[#008069] w-3.5 h-3.5"
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Users Table (32px row height, 4px radius) */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                {columnsVisibility.userId && <th className="px-3.5">User ID</th>}
                {columnsVisibility.name && <th className="px-3.5">Name</th>}
                {columnsVisibility.email && <th className="px-3.5">Email</th>}
                {columnsVisibility.designation && <th className="px-3.5">Designation</th>}
                {columnsVisibility.phoneNumber && <th className="px-3.5">Phone Number</th>}
                {columnsVisibility.role && <th className="px-3.5">Role</th>}
                {columnsVisibility.mappedNumbers && <th className="px-3.5 text-center">Mapped Numbers</th>}
                {columnsVisibility.mappedAudiences && <th className="px-3.5 text-center">Mapped Audiences</th>}
                {columnsVisibility.active && <th className="px-3.5 text-center">Active</th>}
                {columnsVisibility.actions && <th className="px-3.5 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filtered.map((u) => (
                <tr
                  key={u.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  {columnsVisibility.userId && (
                    <td className="px-3.5 font-mono font-semibold text-gray-700 dark:text-gray-300">
                      {u.userId}
                    </td>
                  )}

                  {columnsVisibility.name && (
                    <td className="px-3.5 font-semibold text-gray-900 dark:text-white">
                      {u.name}
                    </td>
                  )}

                  {columnsVisibility.email && (
                    <td className="px-3.5 text-gray-600 dark:text-gray-300 font-mono text-[11px]">
                      {u.email}
                    </td>
                  )}

                  {columnsVisibility.designation && (
                    <td className="px-3.5 text-gray-500">
                      {u.designation}
                    </td>
                  )}

                  {columnsVisibility.phoneNumber && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-600 dark:text-gray-300">
                      {u.phoneNumber}
                    </td>
                  )}

                  {columnsVisibility.role && (
                    <td className="px-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          u.role === "Admin"
                            ? "bg-purple-50 text-purple-700 border border-purple-200"
                            : u.role === "Manager"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-[#E7F7EF] text-[#008069] border border-[#A7F3D0]"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                  )}

                  {columnsVisibility.mappedNumbers && (
                    <td className="px-3.5 text-center font-semibold text-gray-700 dark:text-gray-300">
                      {u.mappedNumbers}
                    </td>
                  )}

                  {columnsVisibility.mappedAudiences && (
                    <td className="px-3.5 text-center font-semibold text-gray-700 dark:text-gray-300">
                      {u.mappedAudiences}
                    </td>
                  )}

                  {columnsVisibility.active && (
                    <td className="px-3.5 text-center">
                      <button
                        onClick={() => toggleActive(u.id)}
                        className={`w-8 h-4 rounded-full transition-colors relative p-0.5 inline-block ${
                          u.active ? "bg-[#008069]" : "bg-gray-300 dark:bg-gray-600"
                        }`}
                      >
                        <span
                          className={`w-3 h-3 rounded-full bg-white block transition-transform shadow-2xs ${
                            u.active ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </td>
                  )}

                  {columnsVisibility.actions && (
                    <td className="px-3.5 text-center">
                      <button className="p-1 rounded-[4px] text-gray-400 hover:text-gray-700 dark:hover:text-white">
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3">
          <div className="flex items-center gap-4">
            <span>Showing 1 to {filtered.length} of 4 results</span>
            <div className="flex items-center gap-1.5">
              <span>Rows per page</span>
              <select className="h-7 border border-gray-300 dark:border-gray-700 rounded-[4px] px-2 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200">
                <option>20</option>
                <option>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span>Page {page} of 1</span>
            <div className="flex items-center gap-1">
              <button
                disabled
                className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-400 opacity-60 cursor-not-allowed"
              >
                Previous
              </button>
              <button
                className="w-7 h-7 rounded-[4px] font-semibold text-xs flex items-center justify-center bg-[#008069] text-white shadow-2xs"
              >
                1
              </button>
              <button
                disabled
                className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-400 opacity-60 cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
