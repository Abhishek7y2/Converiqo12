"use client";

import React, { useState } from "react";
import {
  Briefcase,
  Plus,
  CheckCircle,
  Clock,
  AlertCircle,
  Users,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

export interface DealItem {
  id: string;
  name: string;
  amount: string;
  stage: string;
  closeDate: string;
}

export interface TaskItem {
  id: string;
  title: string;
  dueDate: string;
  priority: "Urgent" | "High" | "Normal";
  completed: boolean;
}

export interface RelatedContact {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
}

export interface AssociatedDealsProps {
  deals?: DealItem[];
  tasks?: TaskItem[];
  relatedContacts?: RelatedContact[];
  onAddDeal?: () => void;
  onAddTask?: () => void;
}

export default function AssociatedDealsCard({
  deals = [
    {
      id: "deal-01",
      name: "Outbound Dispatch Voice Suite",
      amount: "$36,000",
      stage: "Proposal Sent",
      closeDate: "15 Nov 2026",
    },
  ],
  tasks = [
    {
      id: "task-01",
      title: "Send technical architecture whitepaper",
      dueDate: "Tomorrow",
      priority: "High",
      completed: false,
    },
    {
      id: "task-02",
      title: "Follow up on pricing approval",
      dueDate: "Friday",
      priority: "Normal",
      completed: false,
    },
  ],
  relatedContacts = [
    {
      id: "c-01",
      name: "Pooja Malhotra",
      role: "Head of Procurement",
      email: "pooja.m@acme.com",
      phone: "+91 98200 12345",
    },
  ],
  onAddDeal,
  onAddTask,
}: AssociatedDealsProps) {
  const [taskList, setTaskList] = useState(tasks);

  const toggleTask = (id: string) => {
    setTaskList((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  return (
    <div className="space-y-3">
      {/* 1. Deals / Opportunities */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[#0B5FD3]" />
            <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
              Deals ({deals.length})
            </h3>
          </div>
          {onAddDeal && (
            <button
              type="button"
              onClick={onAddDeal}
              className="text-xs text-[#0B5FD3] dark:text-[#8eb0ff] font-medium hover:underline inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add Deal</span>
            </button>
          )}
        </div>

        <div className="space-y-2">
          {deals.map((deal) => (
            <div
              key={deal.id}
              className="p-2.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-gray-200 dark:border-gray-700 space-y-1 text-xs"
            >
              <div className="flex items-start justify-between gap-1">
                <span className="font-semibold text-gray-900 dark:text-white truncate">
                  {deal.name}
                </span>
                <span className="font-bold text-[#17793F] dark:text-emerald-400 tabular-nums">
                  {deal.amount}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                <span className="inline-block px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-medium">
                  {deal.stage}
                </span>
                <span>Closes: {deal.closeDate}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Tasks & Next Steps */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0B5FD3]" />
            <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
              Tasks & Reminders
            </h3>
          </div>
          {onAddTask && (
            <button
              type="button"
              onClick={onAddTask}
              className="text-xs text-[#0B5FD3] dark:text-[#8eb0ff] font-medium hover:underline inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>New Task</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {taskList.map((task) => (
            <div
              key={task.id}
              onClick={() => toggleTask(task.id)}
              className="flex items-start gap-2 p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800/60 cursor-pointer text-xs border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition-colors"
            >
              <input
                type="checkbox"
                checked={task.completed}
                onChange={() => toggleTask(task.id)}
                className="mt-0.5 rounded text-[#0B5FD3] focus:ring-0 cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <p
                  className={[
                    "m-0 leading-tight",
                    task.completed
                      ? "line-through text-gray-400"
                      : "text-gray-800 dark:text-gray-200 font-medium",
                  ].join(" ")}
                >
                  {task.title}
                </p>
                <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-0.5">
                  <span>Due: {task.dueDate}</span>
                  {task.priority === "High" && (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      · High Priority
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Related Decision Makers / Contacts */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0B5FD3]" />
            <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
              Related Contacts
            </h3>
          </div>
        </div>

        <div className="space-y-2">
          {relatedContacts.map((contact) => (
            <div
              key={contact.id}
              className="p-2 rounded bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-gray-900 dark:text-white">
                  {contact.name}
                </span>
                <span className="text-[10px] text-gray-500">{contact.role}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-gray-500">
                <a
                  href={`mailto:${contact.email}`}
                  className="text-[#0B5FD3] hover:underline truncate max-w-[150px]"
                >
                  {contact.email}
                </a>
                <a
                  href={`tel:${contact.phone}`}
                  className="text-gray-700 dark:text-gray-300 font-medium"
                >
                  {contact.phone}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

