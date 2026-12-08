"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  RotateCw,
  Plus,
  Search,
  ChevronDown,
  SlidersHorizontal,
  MoreVertical,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ArrowUpDown,
  Trash2,
  Copy,
  Edit,
  Power,
  Eye,
} from "lucide-react";
import { AutomationFlow } from "./data/automationData";
import { automationService } from "@/services/automationService";
import AddFlowModal from "./components/AddFlowModal";
import VisualFlowBuilder from "./components/VisualFlowBuilder";

export default function AutomationPage() {
  const [flows, setFlows] = useState<AutomationFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedColumn, setSelectedColumn] = useState("All columns");
  const [showColumnDropdown, setShowColumnDropdown] = useState(false);

  const loadFlows = useCallback(async () => {
    setLoading(true);
    try {
      const data = await automationService.listWorkflows();
      setFlows(data);
    } catch (err) {
      console.error("[Automation] Failed to load workflows:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlows();
  }, [loadFlows]);

  // Modal and Builder state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeBuilderFlow, setActiveBuilderFlow] = useState<AutomationFlow | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Sorting state
  const [sortField, setSortField] = useState<keyof AutomationFlow>("createdAt");
  const [sortAsc, setSortAsc] = useState(false);

  // Pagination state
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Dynamic status counters
  const activeCount = useMemo(
    () => flows.filter((f) => f.status === "Active").length,
    [flows]
  );
  const inactiveCount = useMemo(
    () => flows.filter((f) => f.status === "Inactive").length,
    [flows]
  );

  // Filtered & Sorted Flows
  const processedFlows = useMemo(() => {
    let result = [...flows];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((f) => {
        if (selectedColumn === "Flow Name") return f.name.toLowerCase().includes(q);
        if (selectedColumn === "Event") return f.event.toLowerCase().includes(q);
        if (selectedColumn === "Description") return f.description.toLowerCase().includes(q);
        return (
          f.name.toLowerCase().includes(q) ||
          f.event.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.createdAt.toLowerCase().includes(q)
        );
      });
    }

    // Sort
    result.sort((a, b) => {
      const valA = a[sortField] || "";
      const valB = b[sortField] || "";
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return result;
  }, [flows, searchQuery, selectedColumn, sortField, sortAsc]);

  const totalCount = processedFlows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage));
  const paginatedFlows = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return processedFlows.slice(start, start + rowsPerPage);
  }, [processedFlows, currentPage, rowsPerPage]);

  const handleSort = (field: keyof AutomationFlow) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleToggleStatus = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = flows.find((f) => f.id === id);
    if (!target) return;
    const nextActive = target.status !== "Active";
    setFlows((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, status: nextActive ? "Active" : "Inactive" } : f
      )
    );
    try {
      const updated = await automationService.toggleWorkflow(id, nextActive);
      setFlows((prev) => prev.map((f) => (f.id === id ? updated : f)));
    } catch (err) {
      console.error("[Automation] Failed to toggle workflow:", err);
      loadFlows();
    }
  };

  const handleToggleBulk = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = flows.find((f) => f.id === id);
    if (!target) return;
    const nextBulk = !target.bulkWorkflow;
    setFlows((prev) =>
      prev.map((f) => (f.id === id ? { ...f, bulkWorkflow: nextBulk } : f))
    );
    try {
      const updated = await automationService.updateWorkflow(id, {
        bulkWorkflow: nextBulk,
      });
      setFlows((prev) => prev.map((f) => (f.id === id ? updated : f)));
    } catch (err) {
      console.error("[Automation] Failed to update bulkWorkflow:", err);
      loadFlows();
    }
  };

  const handleCreateFlow = async (
    newFlow: Omit<AutomationFlow, "id" | "createdAt" | "updatedAt">
  ) => {
    try {
      const created = await automationService.createWorkflow(newFlow);
      setFlows((prev) => [created, ...prev]);
      setActiveBuilderFlow(created);
    } catch (err) {
      console.error("[Automation] Failed to create workflow:", err);
    }
  };

  const handleDeleteFlow = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this workflow?")) {
      setFlows((prev) => prev.filter((f) => f.id !== id));
      setActiveMenuId(null);
      try {
        await automationService.deleteWorkflow(id);
      } catch (err) {
        console.error("[Automation] Failed to delete workflow:", err);
        loadFlows();
      }
    }
  };

  const handleDuplicateFlow = async (flow: AutomationFlow, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveMenuId(null);
    try {
      const copy = await automationService.createWorkflow({
        name: `${flow.name} (Copy)`,
        event: flow.event,
        description: flow.description === "-" ? "" : flow.description,
        status: "Inactive",
        bulkWorkflow: flow.bulkWorkflow,
        nodes: flow.nodes || [],
        connections: flow.connections || [],
      });
      setFlows((prev) => [copy, ...prev]);
    } catch (err) {
      console.error("[Automation] Failed to duplicate workflow:", err);
    }
  };

  // If viewing or editing a visual flow
  if (activeBuilderFlow) {
    return (
      <VisualFlowBuilder
        flowId={activeBuilderFlow.id}
        flowName={activeBuilderFlow.name}
        onBack={() => setActiveBuilderFlow(null)}
        onSave={async (updated) => {
          setFlows((prev) =>
            prev.map((f) =>
              f.id === activeBuilderFlow.id ? { ...f, ...updated } : f
            )
          );
          try {
            const saved = await automationService.updateWorkflow(
              activeBuilderFlow.id,
              updated
            );
            setFlows((prev) =>
              prev.map((f) => (f.id === activeBuilderFlow.id ? saved : f))
            );
          } catch (err) {
            console.error("[Automation] Failed to save builder changes:", err);
          }
        }}
      />
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          {/* Search container with left column selector */}
          <div className="flex items-center bg-white border border-[#D1D5DB] rounded-lg shadow-sm h-10 px-3 w-full max-w-[420px] relative">
            <div
              onClick={() => setShowColumnDropdown(!showColumnDropdown)}
              className="flex items-center gap-1 text-[13px] text-gray-700 font-medium pr-3 border-r border-gray-200 cursor-pointer select-none"
            >
              <span>{selectedColumn}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
            </div>

            {showColumnDropdown && (
              <div className="absolute top-11 left-0 bg-white border border-gray-200 rounded-lg shadow-lg py-1 w-40 z-30 text-[13px]">
                {["All columns", "Flow Name", "Event", "Description"].map(
                  (col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => {
                        setSelectedColumn(col);
                        setShowColumnDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-gray-700"
                    >
                      {col}
                    </button>
                  )
                )}
              </div>
            )}

            <div className="flex items-center flex-1 pl-3">
              <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search all columns..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full text-[13px] bg-transparent outline-none placeholder:text-gray-400 text-gray-800"
              />
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-gray-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]"></span>
              <span>{activeCount} Active</span>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-gray-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]"></span>
              <span>{inactiveCount} Inactive</span>
            </div>

            <button className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-[13px] font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition">
              <SlidersHorizontal className="w-4 h-4 text-gray-600" />
              <span>View</span>
            </button>

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium shadow-sm transition"
            >
              <span>Create New</span>
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Workflow Table */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm flex-1 flex flex-col overflow-hidden">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-gray-200 bg-white text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-6">
                    <div
                      onClick={() => handleSort("name")}
                      className="flex items-center gap-1 cursor-pointer select-none"
                    >
                      <span>FLOW NAME</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div
                      onClick={() => handleSort("event")}
                      className="flex items-center gap-1 cursor-pointer select-none"
                    >
                      <span>EVENT</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div
                      onClick={() => handleSort("description")}
                      className="flex items-center gap-1 cursor-pointer select-none"
                    >
                      <span>DESCRIPTION</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div
                      onClick={() => handleSort("createdAt")}
                      className="flex items-center gap-1 cursor-pointer select-none"
                    >
                      <span>CREATED AT</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div
                      onClick={() => handleSort("updatedAt")}
                      className="flex items-center gap-1 cursor-pointer select-none"
                    >
                      <span>UPDATED AT</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">STATUS</th>
                  <th className="py-3.5 px-6">BULK WORKFLOW</th>
                  <th className="py-3.5 px-6 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedFlows.map((flow, index) => (
                  <tr
                    key={flow.id}
                    className={`hover:bg-[#F0F7FF] transition-colors ${
                      index % 2 === 1 ? "bg-[#F9FBFF]" : "bg-white"
                    }`}
                  >
                    {/* Flow Name */}
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-blue-50 text-[#137BFF] flex items-center justify-center shrink-0">
                          <RotateCw className="w-3.5 h-3.5" />
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBuilderFlow(flow)}
                          className="font-medium text-[#137BFF] hover:underline cursor-pointer text-left truncate max-w-[200px]"
                        >
                          {flow.name}
                        </button>
                      </div>
                    </td>

                    {/* Event */}
                    <td className="py-3.5 px-6 text-gray-700 font-mono text-[12px] truncate max-w-[200px]">
                      {flow.event}
                    </td>

                    {/* Description */}
                    <td className="py-3.5 px-6 text-gray-600 truncate max-w-[220px]">
                      {flow.description}
                    </td>

                    {/* Created At */}
                    <td className="py-3.5 px-6 text-gray-600 text-[12px] whitespace-nowrap">
                      {flow.createdAt}
                    </td>

                    {/* Updated At */}
                    <td className="py-3.5 px-6 text-gray-600 text-[12px] whitespace-nowrap">
                      {flow.updatedAt}
                    </td>

                    {/* Status Toggle */}
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleToggleStatus(flow.id, e)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            flow.status === "Active"
                              ? "bg-[#10B981]"
                              : "bg-gray-200"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                              flow.status === "Active"
                                ? "translate-x-4"
                                : "translate-x-0"
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[12px] font-medium ${
                            flow.status === "Active"
                              ? "text-[#10B981]"
                              : "text-[#EF4444]"
                          }`}
                        >
                          {flow.status}
                        </span>
                      </div>
                    </td>

                    {/* Bulk Workflow Toggle */}
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleToggleBulk(flow.id, e)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            flow.bulkWorkflow ? "bg-[#137BFF]" : "bg-gray-200"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                              flow.bulkWorkflow
                                ? "translate-x-4"
                                : "translate-x-0"
                            }`}
                          />
                        </button>
                        <span className="text-[12px] text-gray-500 font-medium">
                          {flow.bulkWorkflow ? "Yes" : "No"}
                        </span>
                      </div>
                    </td>

                    {/* Actions Menu */}
                    <td className="py-3.5 px-6 text-right relative">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveMenuId(
                            activeMenuId === flow.id ? null : flow.id
                          )
                        }
                        className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {activeMenuId === flow.id && (
                        <div className="absolute right-6 top-10 bg-white border border-gray-200 rounded-lg shadow-xl py-1 w-36 z-30 text-[12px] text-gray-700 text-left">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveBuilderFlow(flow);
                              setActiveMenuId(null);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 hover:text-[#137BFF]"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Edit Builder</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDuplicateFlow(flow, e)}
                            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              handleToggleStatus(flow.id, e);
                              setActiveMenuId(null);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>
                              {flow.status === "Active"
                                ? "Deactivate"
                                : "Activate"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFlow(flow.id, e)}
                            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-red-50 text-red-600 border-t border-gray-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer / Pagination */}
          <div className="flex flex-wrap items-center justify-between px-6 py-3.5 border-t border-gray-200 bg-white text-[13px] text-gray-600">
            <div>Count: {totalCount}</div>

            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <div className="relative">
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-white border border-gray-200 rounded px-2.5 py-1 text-[13px] text-gray-700 pr-7 appearance-none cursor-pointer outline-none focus:border-[#137BFF]"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-2 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(1)}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                  }
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Watermark */}
        <div className="mt-8 text-center text-xs text-gray-400">
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>{" "}
          All Rights Reserved
        </div>
      </div>

      {/* Add New Flow Modal */}
      <AddFlowModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleCreateFlow}
      />
    </div>
  );
}
