"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  Search,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  PlayCircle,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { CrmTaskRecord, TaskPriority, TaskStatus } from "@/types/crmOperations";
import crmOperationsService from "@/services/crmOperationsService";
import CreateTaskModal from "./CreateTaskModal";

function normalizeTaskStatus(raw?: string): TaskStatus {
  const upper = (raw || "NOT_STARTED").toUpperCase();
  if (upper === "COMPLETED") return "Completed";
  if (upper === "IN_PROGRESS" || upper === "IN PROGRESS") return "In Progress";
  if (upper === "OVERDUE") return "Overdue";
  return "Not Started";
}

function normalizeTaskPriority(raw?: string): TaskPriority {
  const upper = (raw || "MEDIUM").toUpperCase();
  if (upper === "HIGH") return "High";
  if (upper === "LOW") return "Low";
  return "Medium";
}

const KANBAN_COLUMNS: { key: TaskStatus; label: string; dotColor: string }[] = [
  { key: "Not Started", label: "NOT STARTED", dotColor: "#9ca3af" },
  { key: "Overdue", label: "OVERDUE", dotColor: "#f43f5e" },
  { key: "In Progress", label: "IN PROGRESS", dotColor: "#8b5cf6" },
  { key: "Completed", label: "COMPLETED", dotColor: "#10b981" },
];

export default function TaskManagementContent() {
  const [tasks, setTasks] = useState<CrmTaskRecord[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "All">("All");

  const loadTasks = useCallback(async () => {
    try {
      const list = await crmOperationsService.getTasks({ limit: 100 });
      const mapped: CrmTaskRecord[] = list.map((t, idx) => ({
        id: t.id,
        taskNumber: `TSK-${String(idx + 1).padStart(3, "0")}`,
        title: t.title,
        description: t.description || "",
        priority: normalizeTaskPriority(t.priority),
        status: normalizeTaskStatus(t.status),
        dueDate: t.dueDate ? new Date(t.dueDate).toISOString().split("T")[0] : "",
        assignedTo: t.assignedTo || "Unassigned",
        linkedRecordType: (t.linkedRecordType?.toLowerCase() as CrmTaskRecord["linkedRecordType"]) || "lead",
        linkedRecordName: t.linkedRecordId || "",
        createdBy: (t as any).createdBy || "System",
        createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : new Date().toISOString(),
      }));
      setTasks(mapped);
    } catch (err) {
      console.error("Failed to fetch tasks:", err);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useCrmRealtimeEvent(["crm.task.created", "crm.task.updated"], () => {
    void loadTasks();
  });

  const handleCreateTask = async (newTask: CrmTaskRecord) => {
    try {
      const created = await crmOperationsService.createTask({
        title: newTask.title,
        description: newTask.description,
        priority: newTask.priority.toUpperCase(),
        status: newTask.status.toUpperCase().replace(" ", "_"),
        dueDate: newTask.dueDate ? new Date(newTask.dueDate).toISOString() : new Date().toISOString(),
        assignedTo: newTask.assignedTo,
      });
      setTasks((prev) => [{ ...newTask, id: created.id || newTask.id }, ...prev]);
      setIsCreateModalOpen(false);
    } catch (err) {
      console.error("Failed to create task:", err);
    }
  };

  const handleMoveStatus = async (taskId: string, newStatus: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );
    try {
      if (newStatus === "Completed") {
        await crmOperationsService.completeTask(taskId);
      } else {
        await crmOperationsService.updateTask(taskId, {
          status: newStatus.toUpperCase().replace(" ", "_"),
        });
      }
    } catch (err) {
      console.error("Failed to update task status:", err);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchSearch =
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.taskNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchPriority =
        priorityFilter === "All" || task.priority === priorityFilter;
      return matchSearch && matchPriority;
    });
  }, [tasks, searchQuery, priorityFilter]);

  const getPriorityDot = (priority: TaskPriority) => {
    switch (priority) {
      case "High":
        return "#10b981"; // In Maglo screenshot, High is emerald dot
      case "Medium":
        return "#f59e0b"; // Medium is orange
      case "Low":
        return "#10b981"; // Low is green
      default:
        return "#6b7280";
    }
  };

  return (
    <div className="w-full text-[#1e293b] select-none">
      {/* Universal Ribbon Header */}
      <CrmSectionTabs activeTab="Tasks" />

      <div className="max-w-[1700px] mx-auto space-y-4 pt-2">
        {/* Top Section: Task Overview & Workload Cards matching Maglo Screenshot */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Task Overview (2 cols on large screen) */}
          <div className="lg:col-span-2 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0f172a] dark:text-white">
              <span className="text-[#137BFF]">::</span>
              <span>Task Overview</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 text-center space-y-2">
                <div className="text-xs font-semibold text-[#1E40AF]">Total Task</div>
                <div className="w-10 h-10 mx-auto rounded-full bg-[#DBEAFE] flex items-center justify-center text-[#1E40AF] font-bold">
                  🌐
                </div>
                <div className="text-2xl font-black text-[#1E3A8A]">254</div>
              </div>

              <div className="bg-[#FAF5FF] border border-[#E9D5FF] rounded-xl p-4 text-center space-y-2">
                <div className="text-xs font-semibold text-[#6B21A8]">In-Progress</div>
                <div className="w-10 h-10 mx-auto rounded-full bg-[#F3E8FF] flex items-center justify-center text-[#6B21A8] font-bold">
                  🚩
                </div>
                <div className="text-2xl font-black text-[#581C87]">1</div>
              </div>

              <div className="bg-[#FFF1F2] border border-[#FECDD3] rounded-xl p-4 text-center space-y-2">
                <div className="text-xs font-semibold text-[#9F1239]">Overdue</div>
                <div className="w-10 h-10 mx-auto rounded-full bg-[#FFE4E6] flex items-center justify-center text-[#9F1239] font-bold">
                  ⚠️
                </div>
                <div className="text-2xl font-black text-[#881337]">49</div>
              </div>

              <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-4 text-center space-y-2">
                <div className="text-xs font-semibold text-[#166534]">Completed</div>
                <div className="w-10 h-10 mx-auto rounded-full bg-[#DCFCE7] flex items-center justify-center text-[#166534] font-bold">
                  👤
                </div>
                <div className="text-2xl font-black text-[#14532D]">204</div>
              </div>
            </div>
          </div>

          {/* Card 2: Workload Donut */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-xl p-5 shadow-sm space-y-3">
            <div className="text-sm font-bold text-[#0f172a] dark:text-white">
              Workload
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search user..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg outline-none bg-transparent"
              />
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-4 text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#8b5cf6]" />
                    <span>In Progress</span>
                  </span>
                  <span className="font-bold text-[#137BFF]">01</span>
                </div>

                <div className="flex items-center justify-between gap-4 text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-gray-300" />
                    <span>Not Started</span>
                  </span>
                  <span className="font-bold text-[#137BFF]">00</span>
                </div>

                <div className="flex items-center justify-between gap-4 text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                    <span>Completed</span>
                  </span>
                  <span className="font-bold text-[#137BFF]">204</span>
                </div>

                <div className="flex items-center justify-between gap-4 text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#f43f5e]" />
                    <span>Overdue</span>
                  </span>
                  <span className="font-bold text-[#137BFF]">49</span>
                </div>
              </div>

              {/* Circular SVG Donut Chart */}
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                  <path
                    className="text-[#DCFCE7]"
                    strokeWidth="5"
                    strokeDasharray="80, 100"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-[#FECDD3]"
                    strokeWidth="5"
                    strokeDasharray="20, 100"
                    strokeDashoffset="-80"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute text-[10px] font-bold text-gray-600">80%</div>
              </div>
            </div>
          </div>
        </div>
        {/* Section Header: All Tasks & Priority Filters matching Screenshot 4 */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-4">
            <h1 className="text-[16px] font-bold text-[#0f172a] dark:text-white">
              All Tasks
            </h1>

            {/* Search tasks input */}
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-[12px] border border-[#cbd5e1] dark:border-[#22365A] rounded-[4px] bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Priority Legend Chips */}
            <div className="flex items-center gap-3 text-[12px] text-[#475569] dark:text-[#94a3b8]">
              <button
                type="button"
                onClick={() => setPriorityFilter(priorityFilter === "High" ? "All" : "High")}
                className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                  priorityFilter === "High"
                    ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold"
                    : "hover:bg-gray-100 dark:hover:bg-[#13243F]"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                <span>High (197)</span>
              </button>
              <button
                type="button"
                onClick={() => setPriorityFilter(priorityFilter === "Medium" ? "All" : "Medium")}
                className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                  priorityFilter === "Medium"
                    ? "bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold"
                    : "hover:bg-gray-100 dark:hover:bg-[#13243F]"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                <span>Medium (48)</span>
              </button>
              <button
                type="button"
                onClick={() => setPriorityFilter(priorityFilter === "Low" ? "All" : "Low")}
                className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                  priorityFilter === "Low"
                    ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
                    : "hover:bg-gray-100 dark:hover:bg-[#13243F]"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#94a3b8]" />
                <span>Low (11)</span>
              </button>
            </div>

            {/* + CREATE TASK Button */}
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[13px] font-semibold rounded-[4px] shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ CREATE TASK</span>
            </button>
          </div>
        </div>

        {/* 4 Kanban Columns matching Screenshot 4 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.key);

            return (
              <div
                key={col.key}
                className="bg-[#f8fafc] dark:bg-[#08111F] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] flex flex-col min-h-[620px] max-h-[calc(100vh-220px)]"
              >
                {/* Column Header */}
                <div className="p-3 border-b border-[#e2e8f0] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: col.dotColor }}
                    />
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[#334155] dark:text-[#E7ECF1]">
                      {col.label} ({colTasks.length})
                    </span>
                  </div>
                </div>

                {/* Column Cards Container */}
                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {colTasks.length === 0 ? (
                    <div className="h-32 flex flex-col items-center justify-center text-center text-[#94a3b8] text-[12px]">
                      <span>No tasks in this column</span>
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task.id}
                        className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] hover:border-[#93c5fd] rounded-[4px] p-3 shadow-2xs hover:shadow-xs transition-all space-y-2 group"
                      >
                        {/* Task Number and Due Date Badge */}
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#2563eb]">
                            {task.taskNumber}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#64748b] dark:text-[#94a3b8] bg-[#f1f5f9] dark:bg-[#13243F] px-2 py-0.5 rounded-[4px]">
                            <Clock className="w-3 h-3 text-[#94a3b8]" />
                            {task.dueDate}
                          </span>
                        </div>

                        {/* Title with Priority Dot */}
                        <div className="flex items-start gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: getPriorityDot(task.priority) }}
                          />
                          <h3 className="text-[13px] font-semibold text-[#0f172a] dark:text-white leading-snug line-clamp-2">
                            {task.title}
                          </h3>
                        </div>

                        {/* Description */}
                        {task.description && (
                          <p className="text-[11px] text-[#64748b] dark:text-gray-400 line-clamp-2">
                            {task.description}
                          </p>
                        )}

                        {/* Card Footer: Created by & Assigned to */}
                        <div className="pt-2 border-t border-[#f1f5f9] dark:border-[#22365A] flex items-center justify-between text-[11px] text-[#64748b] dark:text-gray-400">
                          <span>
                            Created by:{" "}
                            <span className="text-[#334155] dark:text-gray-200 font-medium">
                              {task.createdBy}
                            </span>
                          </span>
                          <span>
                            Assigned to:{" "}
                            <span className="text-[#334155] dark:text-gray-200 font-medium">
                              {task.assignedTo || "N/A"}
                            </span>
                          </span>
                        </div>

                        {/* Quick Status Action menu */}
                        <div className="pt-1 flex items-center justify-between text-[10px] text-[#94a3b8]">
                          <span>Move to:</span>
                          <div className="flex items-center gap-1">
                            {col.key !== "In Progress" && (
                              <button
                                type="button"
                                onClick={() => handleMoveStatus(task.id, "In Progress")}
                                className="px-1.5 py-0.5 bg-[#f5f3ff] dark:bg-[#1e1338] hover:bg-[#ede9fe] text-[#7c3aed] rounded"
                              >
                                Progress
                              </button>
                            )}
                            {col.key !== "Completed" && (
                              <button
                                type="button"
                                onClick={() => handleMoveStatus(task.id, "Completed")}
                                className="px-1.5 py-0.5 bg-[#ecfdf5] dark:bg-[#062419] hover:bg-[#d1fae5] text-[#059669] rounded"
                              >
                                Done
                              </button>
                            )}
                            {col.key !== "Overdue" && (
                              <button
                                type="button"
                                onClick={() => handleMoveStatus(task.id, "Overdue")}
                                className="px-1.5 py-0.5 bg-[#fff1f2] dark:bg-[#2d0f15] hover:bg-[#ffe4e6] text-[#e11d48] rounded"
                              >
                                Overdue
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer brand matching Screenshot 4 */}
        <div className="text-center text-[12px] text-[#94a3b8] py-4">
          © 2026 Converiqo. Powered by ORBIT Enterprise Technologies. All Rights Reserved
        </div>
      </div>

      {/* Create Task Modal */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSave={handleCreateTask}
      />
    </div>
  );
}
