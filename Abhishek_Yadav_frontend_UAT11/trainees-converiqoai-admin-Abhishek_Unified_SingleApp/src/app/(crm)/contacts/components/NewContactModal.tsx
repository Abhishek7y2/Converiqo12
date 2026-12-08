"use client";

import React, { useState } from "react";
import { X, UserPlus } from "lucide-react";
import { CrmContactRecord, ContactStatus } from "@/types/contact";
import Button from "@/components/ui/button/Button";

export interface NewContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (contact: CrmContactRecord) => void;
  organizationsList: string[];
}

export default function NewContactModal({
  isOpen,
  onClose,
  onSave,
  organizationsList,
}: NewContactModalProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [accountName, setAccountName] = useState(organizationsList[0] || "Jgjjai organisation");
  const [role, setRole] = useState("Founder");
  const [department, setDepartment] = useState("Accounts & Bookkeeping");
  const [assignee, setAssignee] = useState("Abh");
  const [status, setStatus] = useState<ContactStatus>("New");
  const [notes, setNotes] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !phone.trim()) return;

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const newRecord: CrmContactRecord = {
      id: String(Math.floor(100 + Math.random() * 900)),
      name: fullName,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      email: email.trim() || `${firstName.toLowerCase()}@${accountName.toLowerCase().replace(/[^a-z]/g, "")}.com`,
      businessEmail: email.trim(),
      accountName,
      role,
      status,
      assignee,
      department,
      createdOn: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      notes,
      dealsCount: 0,
      totalDealValue: 0,
    };

    onSave(newRecord);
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
        className="w-full max-w-xl rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-[var(--radius-sm,2px)] bg-blue-100 dark:bg-blue-900/40 text-[#0B5FD3] flex items-center justify-center font-bold">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white m-0">
                New Contact
              </h3>
              <p className="text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 m-0">
                Add an individual contact to your directory and associate an organization.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                First Name *
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Rajesh"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Sharma"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3] font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. contact@domain.com"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Associated Organization *
              </label>
              <select
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                {organizationsList.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Role / Title
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="Founder">Founder</option>
                <option value="Chairman">Chairman</option>
                <option value="Partner">Partner</option>
                <option value="Career Counselor">Career Counselor</option>
                <option value="Enterprise Inbound">Enterprise Inbound</option>
                <option value="Executive Officer">Executive Officer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="Accounts & Bookkeeping">Accounts & Bookkeeping</option>
                <option value="Administration">Administration</option>
                <option value="Sales & Marketing">Sales & Marketing</option>
                <option value="Engineering">Engineering</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Assignee
              </label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="Abh">Abh</option>
                <option value="Charles Hamilton">Charles Hamilton</option>
                <option value="Rahul Verma">Rahul Verma</option>
                <option value="Aastha Goyal">Aastha Goyal</option>
                <option value="Abhishek Gupta">Abhishek Gupta</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContactStatus)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="New">New</option>
                <option value="Untouched">Untouched</option>
                <option value="Interested">Interested</option>
                <option value="Follow Up Needed">Follow Up Needed</option>
                <option value="Application Status">Application Status</option>
                <option value="Date fixed">Date fixed</option>
                <option value="Closed Converted">Closed Converted</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Internal Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Initial notes on this contact..."
              className="w-full p-2 text-xs rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <Button variant="primary" size="md" type="submit">
              Save Contact
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

