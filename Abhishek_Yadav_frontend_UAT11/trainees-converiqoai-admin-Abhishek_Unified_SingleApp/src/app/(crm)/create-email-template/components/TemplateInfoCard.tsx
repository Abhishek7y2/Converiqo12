"use client";

import React from "react";
import { ChevronDown } from "lucide-react";

interface TemplateInfoCardProps {
  name: string;
  setName: (v: string) => void;
  subject: string;
  setSubject: (v: string) => void;
  entityType: string;
  setEntityType: (v: string) => void;
  errors?: { [key: string]: string };
}

export default function TemplateInfoCard({
  name,
  setName,
  subject,
  setSubject,
  entityType,
  setEntityType,
  errors = {},
}: TemplateInfoCardProps) {
  return (
    <div className="w-full bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-4 shadow-2xs">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Column 1: Template Name */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
            Template Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Intrested Lead"
            className={`w-full h-9 px-3 bg-white dark:bg-[#13243F] border rounded-[4px] text-xs text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-hidden focus:border-[#137BFF] transition-colors ${
              errors.name
                ? "border-red-500"
                : "border-[#E2E8F0] dark:border-[#22365A]"
            }`}
          />
          {errors.name && (
            <span className="text-[11px] text-red-500 mt-1 block">
              {errors.name}
            </span>
          )}
        </div>

        {/* Column 2: Subject */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
            Subject <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. intrested Lead template 1"
            className={`w-full h-9 px-3 bg-white dark:bg-[#13243F] border rounded-[4px] text-xs text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-hidden focus:border-[#137BFF] transition-colors ${
              errors.subject
                ? "border-red-500"
                : "border-[#E2E8F0] dark:border-[#22365A]"
            }`}
          />
          {errors.subject && (
            <span className="text-[11px] text-red-500 mt-1 block">
              {errors.subject}
            </span>
          )}
        </div>

        {/* Column 3: Entity Type */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
            Entity Type <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="w-full h-9 px-3 bg-white dark:bg-[#13243F] border border-[#E2E8F0] dark:border-[#22365A] rounded-[4px] text-xs text-gray-900 dark:text-gray-100 appearance-none focus:outline-hidden focus:border-[#137BFF] transition-colors cursor-pointer pr-8"
            >
              <option value="Lead">Lead</option>
              <option value="Workflow">Workflow</option>
              <option value="Contact">Contact</option>
              <option value="Organization">Organization</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-3 pointer-events-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
