"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Briefcase,
  AlertCircle,
  Clock,
  X,
  Plus,
  ChevronDown,
  Calendar,
  Ticket,
  Users,
  Bell,
  FolderOpen,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { crmOperationsService } from "@/services/crmOperationsService";

export interface KanbanTicket {
  id: string;
  ticketId: string;
  title: string;
  target: string;
  createdDate: string;
  dueDate: string;
  agent: string;
  priority: "Medium" | "High" | "Low" | "Urgent";
  status: "OPEN" | "IN PROGRESS" | "REOPENED" | "RESOLVED" | "CLOSED" | "ON HOLD";
  category?: string;
  description?: string;
}

const COLUMNS: { key: KanbanTicket["status"]; label: string }[] = [
  { key: "OPEN", label: "OPEN" },
  { key: "IN PROGRESS", label: "IN PROGRESS" },
  { key: "REOPENED", label: "REOPENED" },
  { key: "RESOLVED", label: "RESOLVED" },
  { key: "CLOSED", label: "CLOSED" },
  { key: "ON HOLD", label: "ON HOLD" },
];

function mapTaskStatusToTicket(raw?: string): KanbanTicket["status"] {
  const s = (raw || "").toUpperCase();
  if (s === "IN_PROGRESS" || s === "IN PROGRESS") return "IN PROGRESS";
  if (s === "COMPLETED" || s === "DONE" || s === "RESOLVED") return "RESOLVED";
  if (s === "CANCELLED" || s === "CLOSED") return "CLOSED";
  if (s === "ON_HOLD" || s === "ON HOLD") return "ON HOLD";
  if (s === "REOPENED") return "REOPENED";
  return "OPEN";
}

export default function HelpdeskPage() {
  const [tickets, setTickets] = useState<KanbanTicket[]>([]);

  const loadTickets = useCallback(async () => {
    try {
      const tasks = await crmOperationsService.getTasks({ limit: 100 });
      const mapped: KanbanTicket[] = tasks.map((t: any, idx: number) => ({
        id: t.id,
        ticketId: `TKT-${String(idx + 1).padStart(4, "0")}`,
        title: t.title || "Support Ticket",
        target: t.linkedRecordId ? `${t.linkedRecordType || "Record"} #${t.linkedRecordId}` : "General Support",
        createdDate: t.createdAt ? new Date(t.createdAt).toLocaleDateString("en-GB") : "",
        dueDate: t.dueAt ? new Date(t.dueAt).toLocaleDateString("en-GB") : "",
        agent: (t.assignedToName || t.agent || "SY").slice(0, 2).toUpperCase(),
        priority: t.priority === "HIGH" || t.priority === "High" ? "High" : t.priority === "LOW" || t.priority === "Low" ? "Low" : "Medium",
        status: mapTaskStatusToTicket(t.status),
        category: t.category || "Helpdesk",
        description: t.description || "",
      }));
      setTickets(mapped);
    } catch {
      setTickets([]);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);
  const [searchTitle, setSearchTitle] = useState("");
  const [selectedEntity, setSelectedEntity] = useState<string>("All");
  const [selectedPriority, setSelectedPriority] = useState<string>("All");
  const [isRaiseModalOpen, setIsRaiseModalOpen] = useState(false);

  // New ticket modal fields
  const [newTicketName, setNewTicketName] = useState("");
  const [assignedTo, setAssignedTo] = useState("Self");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState("Demo Test One (DEMO_TEST)");
  const [priority, setPriority] = useState<"Medium" | "High" | "Low" | "Urgent">("Medium");
  const [entityType, setEntityType] = useState("None");
  const [linkedEntity, setLinkedEntity] = useState("");
  const [isDescOpen, setIsDescOpen] = useState(false);
  const [description, setDescription] = useState("");

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (searchTitle && !t.title.toLowerCase().includes(searchTitle.toLowerCase())) {
        return false;
      }
      if (selectedPriority !== "All" && t.priority !== selectedPriority) {
        return false;
      }
      return true;
    });
  }, [tickets, searchTitle, selectedPriority]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicketName.trim()) return;

    try {
      await crmOperationsService.createTask({
        title: newTicketName.trim(),
        description: description.trim() || undefined,
        priority: priority.toUpperCase() as any,
        status: "TODO" as any,
        dueAt: dueDate ? new Date(dueDate).toISOString() : undefined,
        category: "Helpdesk",
      } as any);
      await loadTickets();
    } catch {
      // Reload from backend even on partial errors
      await loadTickets();
    }
    setIsRaiseModalOpen(false);
    setNewTicketName("");
    setDescription("");
  };

  const clearFilters = () => {
    setSearchTitle("");
    setSelectedEntity("All");
    setSelectedPriority("All");
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-12">
      {/* Top Universal CRM Ribbon */}
      <CrmSectionTabs activeTab="Helpdesk" />

      {/* Top Header Bar matching Screenshot 18_57_42 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] px-4 py-2 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold tracking-tight text-[#071A3B] dark:text-white">
            Helpdesk
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-[#137BFF] font-bold">
            BETA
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

      {/* Filter and Action Header matching Screenshot 18_57_42 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-3 shadow-2xs space-y-2.5">
        {/* Row 1: Search by Title + Demo Test One Select */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center h-9 px-3 border border-[#137BFF] rounded-[6px] w-full max-w-[340px] bg-white dark:bg-[#13243F] text-xs">
            <div className="flex items-center gap-1.5 text-[#137BFF] font-medium pr-2 border-r border-gray-200 dark:border-gray-700">
              <ChevronDown className="w-3 h-3" />
              <span>Title</span>
            </div>
            <input
              type="text"
              placeholder="Search by Title"
              value={searchTitle}
              onChange={(e) => setSearchTitle(e.target.value)}
              className="pl-2 w-full bg-transparent text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none"
            />
          </div>

          {/* Demo Test One Dropdown */}
          <div className="h-9 px-4 rounded-[6px] bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm">
            <span>Demo Test One</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Row 2: Entity Type, Priority, Date Filters, Clear, + Raise Ticket */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs">
            {/* Entity Type */}
            <div className="h-8 px-3 border border-[#137BFF] rounded-[6px] flex items-center gap-2 text-[#137BFF] bg-white dark:bg-[#13243F] cursor-pointer font-medium hover:bg-blue-50/50">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Entity Type</span>
            </div>

            {/* Priority */}
            <div className="h-8 px-3 border border-[#137BFF] rounded-[6px] flex items-center gap-2 text-[#137BFF] bg-white dark:bg-[#13243F] cursor-pointer font-medium hover:bg-blue-50/50">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Priority</span>
            </div>

            {/* Date Filters */}
            <div className="h-8 px-3 border border-[#137BFF] rounded-[6px] flex items-center gap-2 text-[#137BFF] bg-white dark:bg-[#13243F] cursor-pointer font-medium hover:bg-blue-50/50">
              <Clock className="w-3.5 h-3.5" />
              <span>Date Filters</span>
            </div>

            {/* Clear Button */}
            <button
              type="button"
              onClick={clearFilters}
              className="h-8 px-3 rounded-[6px] bg-[#F87171] hover:bg-red-500 text-white font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <span>Clear</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* + Raise Ticket Button */}
          <button
            type="button"
            onClick={() => setIsRaiseModalOpen(true)}
            className="h-9 px-4 rounded-[6px] bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Raise Ticket</span>
          </button>
        </div>
      </div>

      {/* 6-Column Kanban Board matching Screenshot 18_57_42 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 min-h-[550px]">
        {COLUMNS.map((col) => {
          const colTickets = filteredTickets.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className="bg-[#F8FAFC] dark:bg-[#0E1C33]/60 border border-[#E2E8F0] dark:border-[#22365A] rounded-[8px] flex flex-col p-2.5 space-y-3"
            >
              {/* Column Header */}
              <div className="flex items-center gap-2 px-1 pt-1 pb-2 border-b border-[#E2E8F0] dark:border-[#22365A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                <span className="text-xs font-bold text-gray-800 dark:text-gray-100 tracking-wide">
                  {col.label}
                </span>
                <span className="w-4 h-4 rounded-full bg-gray-200 dark:bg-gray-700 text-[10px] font-bold text-gray-600 dark:text-gray-300 flex items-center justify-center">
                  {colTickets.length}
                </span>
              </div>

              {/* Cards List */}
              <div className="flex-1 space-y-2.5 overflow-y-auto">
                {colTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="bg-white dark:bg-[#13243F] border border-[#FCA5A5]/60 hover:border-[#EF4444] rounded-[8px] p-3 shadow-2xs transition-all hover:shadow-sm space-y-2"
                  >
                    {/* Top Row: Ticket ID + Created Date */}
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1 text-[#2563EB] font-bold">
                        <Ticket className="w-3.5 h-3.5" />
                        <span>{ticket.ticketId}</span>
                      </div>
                      <div className="flex items-center gap-1 text-gray-400 font-medium">
                        <Calendar className="w-3 h-3" />
                        <span>{ticket.createdDate}</span>
                      </div>
                    </div>

                    {/* Title */}
                    <div className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                      {ticket.title}
                    </div>

                    {/* Target / Reference */}
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 whitespace-pre-line">
                      {ticket.target}
                    </div>

                    {/* Bottom Row: Due Date + Avatar + Priority */}
                    <div className="flex items-center justify-between pt-1 border-t border-gray-100 dark:border-gray-800/60 text-[11px]">
                      {/* Due Date (Red) */}
                      <div className="flex items-center gap-1 text-[#E11D48] font-semibold">
                        <Calendar className="w-3 h-3" />
                        <span>{ticket.dueDate}</span>
                      </div>

                      {/* Right info: Avatar + Priority Badge */}
                      <div className="flex items-center gap-2">
                        {/* Avatar */}
                        <div className="w-5 h-5 rounded-full bg-[#EA580C] text-white text-[9px] font-bold flex items-center justify-center">
                          {ticket.agent}
                        </div>

                        {/* Priority Pill */}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 border ${
                            ticket.priority === "High" || ticket.priority === "Urgent"
                              ? "bg-red-50 text-red-600 border-red-200"
                              : ticket.priority === "Medium"
                              ? "bg-amber-50 text-amber-600 border-amber-200"
                              : "bg-emerald-50 text-emerald-600 border-emerald-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              ticket.priority === "High" || ticket.priority === "Urgent"
                                ? "bg-red-600"
                                : ticket.priority === "Medium"
                                ? "bg-amber-600"
                                : "bg-emerald-600"
                            }`}
                          />
                          <span>{ticket.priority}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {colTickets.length === 0 && (
                  <div className="h-32 flex items-center justify-center text-xs text-gray-400 font-medium border border-dashed border-gray-200 dark:border-gray-800 rounded-[6px]">
                    No tickets
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Raise New Ticket Modal matching Screenshot 18_58_19 */}
      {isRaiseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[12px] shadow-2xl w-full max-w-[560px] overflow-hidden border border-[#e2e8f0] dark:border-[#22365A]">
            {/* Modal Header */}
            <div className="px-6 py-4 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#22365A] bg-[#f8fafc]/50 dark:bg-[#13243F]/30">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-[#137BFF]">
                  <Ticket className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-gray-900 dark:text-white leading-tight">
                    Raise New Ticket
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Manage, update and create tickets with just one click
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRaiseModalOpen(false)}
                className="w-6 h-6 rounded-full bg-[#137BFF] hover:bg-blue-600 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateTicket} className="p-6 space-y-4">
              {/* Ticket Name */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Ticket Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ticket Name"
                  value={newTicketName}
                  onChange={(e) => setNewTicketName(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
                />
              </div>

              {/* Row 1: Assigned To + Due Date */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Assigned To
                  </label>
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-[#137BFF] font-medium cursor-pointer">
                    <span>{assignedTo}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Due Date
                  </label>
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-gray-400 cursor-pointer">
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full bg-transparent text-xs text-gray-800 dark:text-gray-200 focus:outline-none"
                    />
                    <Calendar className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  </div>
                </div>
              </div>

              {/* Row 2: Category + Priority */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-[#137BFF] font-medium cursor-pointer">
                    <span className="truncate">{category}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300 shrink-0" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Priority <span className="text-red-500">*</span>
                  </label>
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs font-semibold text-amber-500 cursor-pointer">
                    <span>{priority}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
                  </div>
                </div>
              </div>

              {/* Row 3: Entity Type + Linked Entity */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Entity Type
                  </label>
                  <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center justify-between text-xs text-[#137BFF] font-medium cursor-pointer">
                    <span>{entityType}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Linked Entity
                  </label>
                  <input
                    type="text"
                    placeholder="Select entity type first"
                    disabled
                    value={linkedEntity}
                    onChange={(e) => setLinkedEntity(e.target.value)}
                    className="w-full h-9 px-3 text-xs border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-gray-50 dark:bg-gray-800 text-gray-400 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Collapsible Ticket Description Accordion */}
              <div className="border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsDescOpen(!isDescOpen)}
                  className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-50/50 dark:bg-[#13243F]/40"
                >
                  <span>Ticket Description</span>
                  <Plus
                    className={`w-3.5 h-3.5 text-gray-500 transition-transform ${
                      isDescOpen ? "rotate-45" : ""
                    }`}
                  />
                </button>
                {isDescOpen && (
                  <div className="p-3 border-t border-[#cbd5e1] dark:border-[#22365A] bg-white dark:bg-[#13243F]">
                    <textarea
                      rows={3}
                      placeholder="Enter detailed ticket description..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full text-xs text-gray-800 dark:text-gray-200 bg-transparent focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full h-10 rounded-[6px] bg-[#7598F5] hover:bg-[#5E83E8] text-white text-xs font-bold tracking-wide transition-colors shadow-sm"
                >
                  Create Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Maglo Global Footer */}
      <footer className="pt-6 pb-2 text-xs text-gray-500 text-left border-t border-gray-100 dark:border-gray-800">
        <div>
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>
        </div>
        <div>All Rights Reserved</div>
      </footer>
    </div>
  );
}
