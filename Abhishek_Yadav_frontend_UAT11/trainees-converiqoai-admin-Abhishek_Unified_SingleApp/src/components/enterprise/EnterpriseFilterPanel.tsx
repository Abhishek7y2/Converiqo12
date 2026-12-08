"use client";

import React from "react";
import type { FilterFieldDef, FilterValues } from "./types";
import { cn } from "./density";

export type EnterpriseFilterPanelProps = {
  fields: FilterFieldDef[];
  values: FilterValues;
  onChange: (values: FilterValues) => void;
  onClear?: () => void;
  onApply?: () => void;
  className?: string;
};

const EnterpriseFilterPanel: React.FC<EnterpriseFilterPanelProps> = ({
  fields,
  values,
  onChange,
  onClear,
  onApply,
  className,
}) => {
  const setField = (id: string, value: FilterValues[string]) => {
    onChange({ ...values, [id]: value });
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-lg p-3 space-y-3",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Filters
        </h3>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-[#3366CC] hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-0.5">
        {fields.map((field) => (
          <label key={field.id} className="block space-y-1">
            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
              {field.label}
            </span>
            {field.type === "select" ? (
              <select
                value={(values[field.id] as string) ?? ""}
                onChange={(e) => setField(field.id, e.target.value)}
                className="w-full h-8 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#3366CC]/35"
              >
                <option value="">All</option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : field.type === "dateRange" ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={
                    Array.isArray(values[field.id])
                      ? (values[field.id] as [string | null, string | null])[0] ??
                        ""
                      : ""
                  }
                  onChange={(e) => {
                    const prev = Array.isArray(values[field.id])
                      ? (values[field.id] as [string | null, string | null])
                      : [null, null];
                    setField(field.id, [e.target.value || null, prev[1]]);
                  }}
                  className="w-full h-8 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#3366CC]/35"
                />
                <span className="text-gray-400 text-xs">–</span>
                <input
                  type="date"
                  value={
                    Array.isArray(values[field.id])
                      ? (values[field.id] as [string | null, string | null])[1] ??
                        ""
                      : ""
                  }
                  onChange={(e) => {
                    const prev = Array.isArray(values[field.id])
                      ? (values[field.id] as [string | null, string | null])
                      : [null, null];
                    setField(field.id, [prev[0], e.target.value || null]);
                  }}
                  className="w-full h-8 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#3366CC]/35"
                />
              </div>
            ) : (
              <input
                type="text"
                value={(values[field.id] as string) ?? ""}
                onChange={(e) => setField(field.id, e.target.value)}
                placeholder={field.placeholder}
                className="w-full h-8 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3366CC]/35"
              />
            )}
          </label>
        ))}
      </div>

      {onApply && (
        <button
          type="button"
          onClick={onApply}
          className="w-full h-8 rounded-md bg-[#3366CC] text-white text-xs font-semibold hover:bg-[#2952a3] transition-colors"
        >
          Apply filters
        </button>
      )}
    </div>
  );
};

export default EnterpriseFilterPanel;
