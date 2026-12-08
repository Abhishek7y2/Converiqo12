"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";

export interface DashboardOption {
  value: string;
  label: string;
}

export interface DashboardMultiSelectProps {
  options: DashboardOption[];
  value: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  maxSelections?: number;
  onSearch?: (query: string) => void;
  searchPlaceholder?: string;
  showSelectAll?: boolean;
  showClearAll?: boolean;
}

/**
 * Enterprise-grade multi-select dropdown component for dashboard selection.
 * 
 * Features:
 * - Fixed height input field that never expands
 * - Floating popover dropdown (never overlaps form elements)
 * - Compact selection summary ("2 Dashboards Selected")
 * - Search/filter capability
 * - Select All / Clear All actions
 * - Checkbox-based selection
 * - Keyboard navigation support
 * - Proper ARIA attributes
 * - Responsive behavior
 * - Enterprise SaaS appearance
 */
export const DashboardMultiSelect: React.FC<DashboardMultiSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = "Select dashboards",
  error = false,
  disabled = false,
  maxSelections,
  onSearch,
  searchPlaceholder = "Search dashboards...",
  showSelectAll = true,
  showClearAll = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Filter options based on search query
  const filteredOptions = React.useMemo(() => {
    if (!searchQuery.trim()) return options;
    const query = searchQuery.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        opt.value.toLowerCase().includes(query)
    );
  }, [options, searchQuery]);

  // Get display text
  const getDisplayText = useCallback(() => {
    if (value.length === 0) return placeholder;
    if (value.length === 1) return "1 Dashboard Selected";
    if (value.length === options.length) return "All Dashboards Selected";
    return `${value.length} Dashboards Selected`;
  }, [value, options.length, placeholder]);

  // Handle option toggle
  const handleToggleOption = (optionValue: string) => {
    if (maxSelections && value.length >= maxSelections && !value.includes(optionValue)) {
      return; // Don't allow selecting more if maxSelections reached
    }
    const newValue = value.includes(optionValue)
      ? value.filter((v) => v !== optionValue)
      : [...value, optionValue];
    onChange(newValue);
  };

  // Handle Select All
  const handleSelectAll = () => {
    const allValues = options.map((opt) => opt.value);
    onChange(allValues);
  };

  // Handle Clear All
  const handleClearAll = () => {
    onChange([]);
  };

  // Handle search
  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setHighlightedIndex(-1);
    onSearch?.(query);
  };

  // Clear search when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      setHighlightedIndex(-1);
    }
  }, [isOpen]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      setIsOpen(true);
      return;
    }

    if (!isOpen) return;

    switch (e.key) {
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
        break;
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < filteredOptions.length - 1 ? prev + 1 : prev
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          handleToggleOption(filteredOptions[highlightedIndex].value);
        }
        break;
      default:
        break;
    }
  };

  // Click outside handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Position popover to avoid viewport overflow
  const [popoverStyles, setPopoverStyles] = useState<React.CSSProperties>({});
  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const popoverHeight = 350; // approximate max height

      // Check if there's enough space below
      const spaceBelow = window.innerHeight - rect.bottom;
      const shouldOpenAbove = spaceBelow < popoverHeight;

      setPopoverStyles({
        top: shouldOpenAbove ? undefined : rect.bottom + 8,
        bottom: shouldOpenAbove ? window.innerHeight - rect.top + 8 : undefined,
        left: rect.left,
        width: rect.width,
      });
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) {
            setTimeout(() => inputRef.current?.focus(), 0);
          }
        }}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-disabled={disabled}
        className={`relative w-full h-12 px-3 py-2 rounded-lg border text-left transition-all flex items-center justify-between ${
          error
            ? "border-red-500 bg-red-50 dark:bg-red-950/20"
            : "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
        } ${
          disabled
            ? "bg-gray-100 dark:bg-gray-800 cursor-not-allowed opacity-50"
            : "hover:border-gray-400 dark:hover:border-gray-500"
        } ${
          isOpen
            ? "ring-2 ring-blue-500 ring-offset-0 dark:ring-blue-400 border-blue-500 dark:border-blue-400"
            : ""
        }`}
      >
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">
          {getDisplayText()}
        </span>
        <svg
          className={`w-4 h-4 ml-2 text-gray-400 dark:text-gray-500 shrink-0 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {/* Floating Popover */}
      {isOpen && (
        <div
          ref={popoverRef}
          style={popoverStyles}
          className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg"
          role="listbox"
        >
          {/* Sticky Header with Search and Actions */}
          <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-3 space-y-2 rounded-t-lg">
            {/* Selection Summary */}
            <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-400 px-1">
              <span className="font-medium">
                {value.length === 0
                  ? "No selection"
                  : value.length === options.length
                  ? `All ${options.length} selected`
                  : `${value.length} of ${options.length} selected`}
              </span>
            </div>

            {/* Search Input */}
            <input
              ref={inputRef}
              type="text"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
              aria-label="Search dashboards"
            />

            {/* Action Buttons */}
            <div className="flex gap-2">
              {showSelectAll && (
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="flex-1 px-2 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700 rounded transition-colors"
                >
                  Select All
                </button>
              )}
              {showClearAll && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="flex-1 px-2 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-64 overflow-y-auto p-1 space-y-0">
            {filteredOptions.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                No dashboards found
              </div>
            ) : (
              filteredOptions.map((option, index) => {
                const isSelected = value.includes(option.value);
                const isHighlighted = highlightedIndex === index;
                return (
                  <label
                    key={option.value}
                    className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${
                      isHighlighted
                        ? "bg-blue-50 dark:bg-gray-700"
                        : "hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    }`}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => handleToggleOption(option.value)}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      disabled={
                        !!(maxSelections &&
                        value.length >= maxSelections &&
                        !isSelected)
                      }
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600 dark:bg-gray-700 dark:border-gray-600"
                      aria-label={`Toggle ${option.label}`}
                    />
                    <span className="flex-1 text-sm text-gray-900 dark:text-white font-medium">
                      {option.label}
                    </span>
                    {isSelected && (
                      <svg
                        className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardMultiSelect;
