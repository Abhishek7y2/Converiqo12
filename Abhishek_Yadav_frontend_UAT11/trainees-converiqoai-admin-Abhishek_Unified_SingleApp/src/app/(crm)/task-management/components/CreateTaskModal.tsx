"use client";

import React, { useState } from "react";
import { X, CheckSquare } from "lucide-react";
import { CrmTaskRecord, TaskPriority, TaskStatus } from "@/types/crmOperations";
import Button from "@/components/ui/button/Button";

export interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: CrmTaskRecord) => void;
}

export default function CreateTaskModal({
  isOpen,
  onClose,
  onSave,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("High");
  const [status, setStatus] = useState<TaskStatus>("Not Started");
  const [dueDate, setDueDate] = useState("");
  const [assignedTo, setAssignedTo] = useState("Charles Hamilton");
  const [linkedRecord, setLinkedRecord] = useState("Lead #1484116");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newTaskNum = Math.floor(630 + Math.random() * 50);
    const newTask: CrmTaskRecord = {
      id: `tsk-${newTaskNum}`,
      taskNumber: `# ${newTaskNum}`,
      title: title.trim(),
      description: description.trim() || "Follow up on customer task.",
      priority,
      status,
      dueDate: dueDate || "25/10/2026",
      assignedTo,
      createdBy: "Charles Hamilton",
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
      linkedRecord,
      linkedRecordType: "lead",
    };

    onSave(newTask);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.45))" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg rounded-[var(--radius-md,4px)] bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-3.5 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-[var(--radius-sm,2px)] bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <CheckSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white m-0">
                Create New CRM Task
              </h3>
              <p className="text-[11px] text-gray-500 m-0">
                Assign an operational task to a sales representative with priority and deadlines.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 max-h-[80vh] overflow-y-auto">
          <div>
            <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. KYC Document Verification Task"
              className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Description & Work Instructions
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed instructions for the assigned agent..."
              className="w-full p-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Overdue">Overdue</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Assigned Employee
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option value="Charles Hamilton">Charles Hamilton</option>
                <option value="Abhishek Gupta">Abhishek Gupta</option>
                <option value="Aastha Goyal">Aastha Goyal</option>
                <option value="hamza ali">hamza ali</option>
                <option value="Abh">Abh</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Linked CRM Record
            </label>
            <input
              type="text"
              value={linkedRecord}
              onChange={(e) => setLinkedRecord(e.target.value)}
              placeholder="e.g. Lead #1484116 or Contact #241"
              className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          <div className="pt-3 border-t border-gray-200 dark:border-gray-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300"
            >
              Cancel
            </button>
            <Button variant="primary" size="md" type="submit">
              Save Task
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
