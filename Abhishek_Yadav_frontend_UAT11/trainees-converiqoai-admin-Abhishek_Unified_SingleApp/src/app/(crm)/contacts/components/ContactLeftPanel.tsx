"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronUp, ChevronDown, Pencil, Check, X } from "lucide-react";
import { CrmContactRecord } from "@/types/contact";

interface ContactLeftPanelProps {
  contact: CrmContactRecord;
  onUpdatePersonalDetails?: (updated: Partial<CrmContactRecord>) => void;
}

export default function ContactLeftPanel({
  contact,
  onUpdatePersonalDetails,
}: ContactLeftPanelProps) {
  const [personalOpen, setPersonalOpen] = useState(true);
  const [accountOpen, setAccountOpen] = useState(true);

  // Quick edit mode for personal details
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [formData, setFormData] = useState({
    name: contact.name || "Harshita Agarwal",
    email: contact.email || "raja@gmail.com",
    phone: contact.phone || "8096523147",
    businessEmail: contact.businessEmail || "raja@gmail.com",
    role: contact.role || "Founder",
    department: contact.department || "Accounts & Bookkeeping",
  });

  const handleSave = () => {
    onUpdatePersonalDetails?.(formData);
    setIsEditingPersonal(false);
  };

  const handleCancel = () => {
    setFormData({
      name: contact.name || "Harshita Agarwal",
      email: contact.email || "raja@gmail.com",
      phone: contact.phone || "8096523147",
      businessEmail: contact.businessEmail || "raja@gmail.com",
      role: contact.role || "Founder",
      department: contact.department || "Accounts & Bookkeeping",
    });
    setIsEditingPersonal(false);
  };

  return (
    <div className="w-full lg:w-[380px] xl:w-[420px] shrink-0 space-y-4">
      {/* 1. Personal Details Accordion Box */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] overflow-hidden shadow-2xs">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#F8FAFD] dark:bg-[#13243F] border-b border-[#E2E8F0] dark:border-[#22365A]">
          <h2 className="text-xs font-bold text-gray-900 dark:text-gray-100">
            Personal Details
          </h2>
          <div className="flex items-center gap-2">
            {!isEditingPersonal ? (
              <button
                type="button"
                onClick={() => setIsEditingPersonal(true)}
                className="text-[#137BFF] hover:text-blue-700 p-0.5 rounded transition-colors"
                title="Edit Personal Details"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleSave}
                  className="text-emerald-600 hover:text-emerald-700 p-0.5"
                  title="Save"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="text-gray-400 hover:text-gray-600 p-0.5"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setPersonalOpen((p) => !p)}
              className="text-gray-500 hover:text-gray-700 p-0.5"
            >
              {personalOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        {personalOpen && (
          <div className="text-xs divide-y divide-gray-100 dark:divide-gray-800">
            {/* Id */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Id
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {contact.id || "241"}
              </span>
            </div>

            {/* Contact Name */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Contact Name
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {isEditingPersonal ? (
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  />
                ) : (
                  contact.name || "Harshita Agarwal"
                )}
              </span>
            </div>

            {/* Email */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Email
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200 truncate">
                {isEditingPersonal ? (
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  />
                ) : (
                  contact.email || "raja@gmail.com"
                )}
              </span>
            </div>

            {/* Phone Number */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Phone Number
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {isEditingPersonal ? (
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  />
                ) : (
                  contact.phone || "8096523147"
                )}
              </span>
            </div>

            {/* Business Email */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Business Email
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200 truncate">
                {isEditingPersonal ? (
                  <input
                    type="email"
                    value={formData.businessEmail}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        businessEmail: e.target.value,
                      })
                    }
                    className="w-full border border-gray-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  />
                ) : (
                  contact.businessEmail || "raja@gmail.com"
                )}
              </span>
            </div>

            {/* Role */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Role
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {isEditingPersonal ? (
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  />
                ) : (
                  contact.role || "Founder"
                )}
              </span>
            </div>

            {/* Department */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Department
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {isEditingPersonal ? (
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) =>
                      setFormData({ ...formData, department: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  />
                ) : (
                  contact.department || "Accounts & Bookkeeping"
                )}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 2. Account Details Accordion Box */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] overflow-hidden shadow-2xs">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#F8FAFD] dark:bg-[#13243F] border-b border-[#E2E8F0] dark:border-[#22365A]">
          <h2 className="text-xs font-bold text-gray-900 dark:text-gray-100">
            Account Details
          </h2>
          <button
            type="button"
            onClick={() => setAccountOpen((p) => !p)}
            className="text-gray-500 hover:text-gray-700 p-0.5"
          >
            {accountOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Content */}
        {accountOpen && (
          <div className="text-xs divide-y divide-gray-100 dark:divide-gray-800">
            {/* Account Name */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Account Name
              </span>
              <span className="col-span-7 font-medium">
                <Link
                  href="/organizations"
                  className="text-[#137BFF] hover:underline"
                >
                  {contact.accountName || "Jaijai_organisation"}
                </Link>
              </span>
            </div>

            {/* Country */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Country
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {contact.country || "N/A"}
              </span>
            </div>

            {/* State */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                State
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {contact.state || "N/A"}
              </span>
            </div>

            {/* City */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                City
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {contact.city || "N/A"}
              </span>
            </div>

            {/* Address Line */}
            <div className="grid grid-cols-12 px-4 py-2.5 hover:bg-gray-50/50 transition-colors">
              <span className="col-span-5 text-gray-500 dark:text-gray-400 font-normal">
                Address Line
              </span>
              <span className="col-span-7 font-medium text-gray-900 dark:text-gray-200">
                {contact.address || "N/A"}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
