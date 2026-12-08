"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Compass,
  Search,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  SlidersHorizontal,
  X,
  Sparkles,
  Layers,
  ArrowRight,
} from "lucide-react";
import MagloHeaderControls from "@/components/layout/MagloHeaderControls";
import apiClient from "@/services/api/api-client";
import { EntityJourneyRecord } from "./data/journeyData";

export default function EntityJourneyListingPage() {
  const [journeys, setJourneys] = useState<EntityJourneyRecord[]>([]);

  const loadJourneys = useCallback(async () => {
    try {
      const res = await apiClient.get("/api/v1/journey/timeline");
      const raw = res.data?.data || res.data?.items || res.data || [];
      if (Array.isArray(raw)) {
        const mapped: EntityJourneyRecord[] = raw.map((item: Record<string, unknown>, idx: number) => ({
          id: String(item.id || `j-${idx + 1}`),
          name: String(item.title || item.name || item.eventType || "Customer Journey"),
          code: String(item.code || `JOURNEY-${String(idx + 1).padStart(2, "0")}`),
          entityType: (item.entityType as EntityJourneyRecord["entityType"]) || "Lead",
          stagesCount: Number(item.stagesCount || 1),
          transitionsCount: Number(item.transitionsCount || 0),
          interTriggersCount: Number(item.interTriggersCount || 0),
          isDefault: Boolean(item.isDefault),
          status: (item.status as EntityJourneyRecord["status"]) || "Active",
          updatedAt: item.updatedAt ? new Date(String(item.updatedAt)).toLocaleDateString() : "Today",
          createdAt: item.createdAt ? new Date(String(item.createdAt)).toLocaleDateString() : "Today",
          createdBy: String(item.createdBy || item.actor || "System"),
        }));
        setJourneys(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch entity journeys:", err);
    }
  }, []);

  useEffect(() => {
    void loadJourneys();
  }, [loadJourneys]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEntityFilter, setSelectedEntityFilter] = useState("All");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("All");
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New Journey Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newJourneyName, setNewJourneyName] = useState("");
  const [newEntityType, setNewEntityType] = useState<EntityJourneyRecord["entityType"]>("Order");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggleDefault = (id: string) => {
    setJourneys((prev) =>
      prev.map((j) => (j.id === id ? { ...j, isDefault: !j.isDefault } : j))
    );
    showToast("Updated default journey configuration.");
  };

  const handleDeleteJourney = (id: string) => {
    setJourneys((prev) => prev.filter((j) => j.id !== id));
    showToast("Journey deleted successfully.");
  };

  const handleCreateJourney = () => {
    if (!newJourneyName.trim()) return;
    const newId = String(Date.now()).slice(-2);
    const newRecord: EntityJourneyRecord = {
      id: newId,
      name: newJourneyName.trim(),
      code: `JOURNEY-${newId}`,
      entityType: newEntityType,
      stagesCount: 2,
      transitionsCount: 1,
      interTriggersCount: 0,
      isDefault: false,
      status: "Active",
      updatedAt: "Just now",
      createdAt: "Today",
      createdBy: "Charles Hamilton",
    };
    setJourneys([newRecord, ...journeys]);
    setIsAddModalOpen(false);
    setNewJourneyName("");
    showToast(`Created new journey ${newRecord.name}`);
  };

  const filteredJourneys = useMemo(() => {
    return journeys.filter((j) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          j.name.toLowerCase().includes(q) ||
          j.code.toLowerCase().includes(q) ||
          j.entityType.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (selectedEntityFilter !== "All" && j.entityType !== selectedEntityFilter) {
        return false;
      }
      if (selectedStatusFilter !== "All" && j.status !== selectedStatusFilter) {
        return false;
      }
      return true;
    });
  }, [journeys, searchQuery, selectedEntityFilter, selectedStatusFilter]);

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 select-none animate-in fade-in">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[4px] shadow-lg text-xs font-semibold bg-gray-900 text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* 1. Global Header Controls */}
      <MagloHeaderControls />

      {/* 2. Top Header & Action Row matching Screenshot */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-[#137BFF] text-white flex items-center justify-center shadow-2xs">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                Entity Journey Management
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Configure lifecycle workflows, stages, transitions, and cross-entity automation triggers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="h-8 px-3 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Journey</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, code or entity..."
                className="w-full h-8 pl-8 pr-3 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
              />
            </div>

            {/* Entity Filter */}
            <div className="relative">
              <select
                value={selectedEntityFilter}
                onChange={(e) => setSelectedEntityFilter(e.target.value)}
                className="h-8 px-3 border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] text-xs appearance-none pr-7 cursor-pointer text-gray-700 dark:text-gray-300"
              >
                <option value="All">All Entities</option>
                <option value="Order">Orders</option>
                <option value="Lead">Leads</option>
                <option value="Invoice">Invoices</option>
                <option value="Deal">Deals</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2.5 pointer-events-none" />
            </div>

            {/* Status Filter */}
            <div className="relative">
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="h-8 px-3 border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] text-xs appearance-none pr-7 cursor-pointer text-gray-700 dark:text-gray-300"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Archived">Archived</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2.5 pointer-events-none" />
            </div>

            {(searchQuery || selectedEntityFilter !== "All" || selectedStatusFilter !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedEntityFilter("All");
                  setSelectedStatusFilter("All");
                }}
                className="h-8 px-2.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 hover:text-gray-900 text-xs font-semibold flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Entity Journeys Table */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 bg-[#F8FAFD] dark:bg-[#13243F]">
                <th className="py-3 px-4 font-bold text-[#137BFF]">Journey Name</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Entity Type</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Code</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Stages</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Transitions</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Inter-Triggers</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Default</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Status</th>
                <th className="py-3 px-4 font-bold text-[#137BFF] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredJourneys.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-400">
                    No entity journeys found matching your search.
                  </td>
                </tr>
              ) : (
                filteredJourneys.map((j, index) => {
                  const isEven = index % 2 === 1;
                  return (
                    <tr
                      key={j.id}
                      className={`h-12 transition-colors ${
                        isEven
                          ? "bg-[#F8FAFD] dark:bg-[#102038]"
                          : "bg-white dark:bg-[#0E1C33]"
                      } hover:bg-[#F0F7FF] dark:hover:bg-[#13243F]`}
                    >
                      {/* Name with link to editor */}
                      <td className="py-2.5 px-4 font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        <Link
                          href={`/entity-journey/${j.id}`}
                          className="text-[#137BFF] hover:underline flex items-center gap-1.5"
                        >
                          <span>{j.name}</span>
                          <ArrowRight className="w-3 h-3 text-gray-400" />
                        </Link>
                      </td>

                      {/* Entity Type Badge */}
                      <td className="py-2.5 px-4">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF]">
                          {j.entityType}
                        </span>
                      </td>

                      {/* Code */}
                      <td className="py-2.5 px-4 font-mono text-[11px] text-gray-600 dark:text-gray-400">
                        {j.code}
                      </td>

                      {/* Stages */}
                      <td className="py-2.5 px-4 font-medium text-gray-700 dark:text-gray-300">
                        <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-xs font-semibold">
                          {j.stagesCount}
                        </span>
                      </td>

                      {/* Transitions */}
                      <td className="py-2.5 px-4 font-medium text-gray-700 dark:text-gray-300">
                        <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-xs font-semibold">
                          {j.transitionsCount}
                        </span>
                      </td>

                      {/* Inter-Triggers */}
                      <td className="py-2.5 px-4 font-medium text-gray-700 dark:text-gray-300">
                        <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-xs font-semibold">
                          {j.interTriggersCount}
                        </span>
                      </td>

                      {/* Default Toggle */}
                      <td className="py-2.5 px-4">
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={j.isDefault}
                            onChange={() => handleToggleDefault(j.id)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-gray-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#137BFF]"></div>
                        </label>
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-4">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          {j.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/entity-journey/${j.id}`}
                            className="p-1 rounded text-gray-500 hover:text-[#137BFF] hover:bg-gray-100 transition-colors"
                            title="Open Visual Builder"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteJourney(j.id)}
                            className="p-1 rounded text-gray-400 hover:text-rose-600 hover:bg-gray-100 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-gray-600 dark:text-gray-400">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span>Items per page</span>
            <div className="relative">
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="h-7 px-2 border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] text-xs appearance-none pr-6 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-1.5 top-2 pointer-events-none" />
            </div>
          </div>

          <span className="font-medium">Count: {filteredJourneys.length}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-400 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="w-7 h-7 rounded bg-[#137BFF] text-white font-bold flex items-center justify-center text-xs shadow-2xs"
          >
            1
          </button>
          <button
            type="button"
            disabled
            className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-400 disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Add Journey Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[8px] p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                Create New Entity Journey
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Journey Name
                </label>
                <input
                  type="text"
                  value={newJourneyName}
                  onChange={(e) => setNewJourneyName(e.target.value)}
                  placeholder="e.g. Enterprise Onboarding Workflow..."
                  className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Entity Type
                </label>
                <select
                  value={newEntityType}
                  onChange={(e) =>
                    setNewEntityType(e.target.value as EntityJourneyRecord["entityType"])
                  }
                  className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100"
                >
                  <option value="Order">Order</option>
                  <option value="Lead">Lead</option>
                  <option value="Invoice">Invoice</option>
                  <option value="Deal">Deal</option>
                  <option value="Contact">Contact</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-3 py-1.5 rounded border border-gray-200 text-xs font-semibold hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateJourney}
                className="px-3 py-1.5 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold shadow-2xs"
              >
                Create Journey
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Maglo Footer */}
      <div className="pt-6 text-center text-xs text-gray-400">
        © 2026{" "}
        <span className="text-[#137BFF] font-medium">
          Converiqo. Powered by ORBIT Enterprise Technologies.
        </span>{" "}
        All Rights Reserved
      </div>
    </div>
  );
}
