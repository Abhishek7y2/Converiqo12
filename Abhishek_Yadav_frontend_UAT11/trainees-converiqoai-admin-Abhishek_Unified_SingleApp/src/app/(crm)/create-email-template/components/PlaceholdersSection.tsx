"use client";

import React from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  PlaceholderMapping,
  ENTITY_SCHEMA,
} from "../../email-configuration/data/templatesData";

interface PlaceholdersSectionProps {
  placeholders: PlaceholderMapping[];
  onChange: (updated: PlaceholderMapping[]) => void;
  entityType: string;
}

export default function PlaceholdersSection({
  placeholders,
  onChange,
  entityType,
}: PlaceholdersSectionProps) {
  const currentEntityConfig = ENTITY_SCHEMA[entityType] || ENTITY_SCHEMA.Lead;

  const handleUpdate = (
    index: number,
    field: keyof PlaceholderMapping,
    value: string
  ) => {
    const next = [...placeholders];
    next[index] = { ...next[index], [field]: value };

    // Reset section & field if entity changed
    if (field === "entityType") {
      const newConfig = ENTITY_SCHEMA[value] || ENTITY_SCHEMA.Lead;
      next[index].section = newConfig.sections[0]?.name || "Personal Details";
      next[index].field = newConfig.sections[0]?.fields[0]?.key || "name";
    }

    // Reset field if section changed
    if (field === "section") {
      const sec = currentEntityConfig.sections.find((s) => s.name === value);
      next[index].field = sec?.fields[0]?.key || "name";
    }

    onChange(next);
  };

  const handleAddPlaceholder = () => {
    const nextNum = placeholders.length + 1;
    const defaultSec = currentEntityConfig.sections[0]?.name || "Personal Details";
    const defaultField =
      currentEntityConfig.sections[0]?.fields[0]?.key || "name";

    onChange([
      ...placeholders,
      {
        id: String(nextNum),
        code: `{{${nextNum}}}`,
        entityType: entityType,
        section: defaultSec,
        field: defaultField,
      },
    ]);
  };

  const handleRemovePlaceholder = (index: number) => {
    if (placeholders.length <= 1) return;
    onChange(placeholders.filter((_, i) => i !== index));
  };

  return (
    <div className="w-full bg-[#F8FAFC] dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200">
          Placeholders
        </h3>
        <button
          type="button"
          onClick={handleAddPlaceholder}
          className="text-[11px] text-[#137BFF] hover:underline font-semibold inline-flex items-center gap-1"
        >
          <Plus className="w-3 h-3" />
          <span>Add Placeholder</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-4 items-start">
        {placeholders.map((ph, idx) => {
          const entityConfig =
            ENTITY_SCHEMA[ph.entityType] || currentEntityConfig;
          const availableSections = entityConfig.sections;
          const currentSectionObj =
            availableSections.find((s) => s.name === ph.section) ||
            availableSections[0];
          const availableFields = currentSectionObj?.fields || [];

          return (
            <div
              key={ph.id || idx}
              className="bg-white dark:bg-[#13243F] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-3.5 shadow-2xs w-full sm:w-[280px] space-y-2.5 relative group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                  {ph.code}:
                </span>
                {placeholders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemovePlaceholder(idx)}
                    className="text-gray-400 hover:text-red-500 transition-colors p-0.5"
                    title="Remove Placeholder"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* 1. Entity Type Dropdown */}
              <div className="relative">
                <select
                  value={ph.entityType}
                  onChange={(e) =>
                    handleUpdate(idx, "entityType", e.target.value)
                  }
                  className="w-full h-8 px-2.5 bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[4px] text-xs text-gray-800 dark:text-gray-200 appearance-none focus:outline-hidden focus:border-[#137BFF] pr-8 cursor-pointer"
                >
                  <option value="Lead">Lead</option>
                  <option value="Workflow">Workflow</option>
                  <option value="Contact">Contact</option>
                  <option value="Organization">Organization</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>

              {/* 2. Section Dropdown */}
              <div className="relative">
                <select
                  value={ph.section}
                  onChange={(e) => handleUpdate(idx, "section", e.target.value)}
                  className="w-full h-8 px-2.5 bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[4px] text-xs text-gray-800 dark:text-gray-200 appearance-none focus:outline-hidden focus:border-[#137BFF] pr-8 cursor-pointer"
                >
                  {availableSections.map((sec) => (
                    <option key={sec.name} value={sec.name}>
                      {sec.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>

              {/* 3. Field Dropdown */}
              <div className="relative">
                <select
                  value={ph.field}
                  onChange={(e) => handleUpdate(idx, "field", e.target.value)}
                  className="w-full h-8 px-2.5 bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[4px] text-xs text-gray-800 dark:text-gray-200 appearance-none focus:outline-hidden focus:border-[#137BFF] pr-8 cursor-pointer"
                >
                  {availableFields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
