'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Calendar as CalendarIcon, X } from 'lucide-react';

export type DateRangePreset =
  | 'customised'
  | 'today'
  | 'last_3_days'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_3_months'
  | 'last_6_months'
  | 'last_1_year';

export interface EnterpriseDateRangePickerProps {
  isOpen: boolean;
  startDate?: Date | null;
  endDate?: Date | null;
  onApply: (range: [Date, Date], presetKey?: DateRangePreset) => void;
  onCancel: () => void;
  onClear: () => void;
  className?: string;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const PRESETS: Array<{ key: DateRangePreset; label: string }> = [
  { key: 'customised', label: 'Customised' },
  { key: 'today', label: 'Today' },
  { key: 'last_3_days', label: 'Last 3 Days' },
  { key: 'last_7_days', label: 'Last 7 Days' },
  { key: 'last_30_days', label: 'Last 30 Days' },
  { key: 'last_3_months', label: 'Last 3 Months' },
  { key: 'last_6_months', label: 'Last 6 Months' },
  { key: 'last_1_year', label: 'Last 1 Year' },
];

const computePresetDates = (preset: DateRangePreset): [Date, Date] => {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  switch (preset) {
    case 'today':
      return [start, end];
    case 'last_3_days': {
      const s = new Date(start);
      s.setDate(s.getDate() - 2);
      return [s, end];
    }
    case 'last_7_days': {
      const s = new Date(start);
      s.setDate(s.getDate() - 6);
      return [s, end];
    }
    case 'last_30_days': {
      const s = new Date(start);
      s.setDate(s.getDate() - 29);
      return [s, end];
    }
    case 'last_3_months': {
      const s = new Date(start);
      s.setMonth(s.getMonth() - 3);
      return [s, end];
    }
    case 'last_6_months': {
      const s = new Date(start);
      s.setMonth(s.getMonth() - 6);
      return [s, end];
    }
    case 'last_1_year': {
      const s = new Date(start);
      s.setFullYear(s.getFullYear() - 1);
      return [s, end];
    }
    case 'customised':
    default:
      return [start, end];
  }
};

const formatDateLabel = (d: Date | null): string => {
  if (!d) return '--';
  const day = d.getDate();
  const month = MONTH_NAMES[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
};

export default function EnterpriseDateRangePicker({
  isOpen,
  startDate,
  endDate,
  onApply,
  onCancel,
  onClear,
  className = '',
}: EnterpriseDateRangePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Range draft state
  const [draftStart, setDraftStart] = useState<Date | null>(startDate || null);
  const [draftEnd, setDraftEnd] = useState<Date | null>(endDate || null);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [activePreset, setActivePreset] = useState<DateRangePreset>('customised');

  // "From" Calendar month/year
  const initialFromDate = startDate || new Date();
  const [fromMonth, setFromMonth] = useState(initialFromDate.getMonth());
  const [fromYear, setFromYear] = useState(initialFromDate.getFullYear());

  // "To" Calendar month/year (defaults to next month or current if from is in past)
  const initialToDate = endDate || (() => {
    const d = new Date(initialFromDate);
    d.setMonth(d.getMonth() + 1);
    return d;
  })();
  const [toMonth, setToMonth] = useState(initialToDate.getMonth());
  const [toYear, setToYear] = useState(initialToDate.getFullYear());

  // Sync from props only when the dialog opens — not while open (presets/day clicks must stick)
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const s = startDate || null;
      const e = endDate || null;
      setDraftStart(s);
      setDraftEnd(e);
      setHoverDate(null);
      setActivePreset('customised');
      if (s) {
        setFromMonth(s.getMonth());
        setFromYear(s.getFullYear());
      }
      if (e) {
        setToMonth(e.getMonth());
        setToYear(e.getFullYear());
      } else if (s) {
        const next = new Date(s);
        next.setMonth(next.getMonth() + 1);
        setToMonth(next.getMonth());
        setToYear(next.getFullYear());
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, startDate, endDate]);

  // Click outside to close (delayed so opening from a <select> change doesn't immediately dismiss)
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (containerRef.current && containerRef.current.contains(target)) return;
      if (
        target.closest('#reporting-period-select') ||
        target.closest('#reporting-period-select-mobile') ||
        target.closest('[data-date-picker-trigger]')
      ) {
        return;
      }
      onCancel();
    };
    const timeoutId = window.setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 250);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onCancel]);

  // Handle preset selection — updates draft only; user confirms with Apply
  const handleSelectPreset = useCallback((preset: DateRangePreset) => {
    setActivePreset(preset);
    if (preset === 'customised') return;

    const [start, end] = computePresetDates(preset);
    setDraftStart(start);
    setDraftEnd(end);
    setHoverDate(null);

    setFromMonth(start.getMonth());
    setFromYear(start.getFullYear());
    setToMonth(end.getMonth());
    setToYear(end.getFullYear());
  }, []);

  // Handle day click
  const handleDayClick = useCallback((date: Date) => {
    setActivePreset('customised');
    const clickedMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);

    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(clickedMidnight);
      setDraftEnd(null);
    } else if (draftStart && !draftEnd) {
      if (clickedMidnight.getTime() < draftStart.getTime()) {
        setDraftStart(clickedMidnight);
        setDraftEnd(null);
      } else {
        const clickedEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
        setDraftEnd(clickedEnd);
      }
    }
  }, [draftStart, draftEnd]);

  // Render a calendar grid
  const renderCalendar = (
    year: number,
    month: number,
    onMonthChange: (m: number) => void,
    onYearChange: (y: number) => void,
    label: 'From' | 'To'
  ) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sunday
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const currentYear = new Date().getFullYear();
    const yearOptions = Array.from({ length: 7 }, (_, i) => currentYear - 4 + i);

    const cells: React.ReactNode[] = [];

    // Previous month filler days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const prevDate = new Date(year, month - 1, daysInPrevMonth - i);
      cells.push(
        <div
          key={`prev-${prevDate.getTime()}`}
          className="h-8 w-8 flex items-center justify-center text-xs text-gray-300 dark:text-gray-600 select-none"
        >
          {daysInPrevMonth - i}
        </div>
      );
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(year, month, day);
      const cellMidnight = new Date(year, month, day, 0, 0, 0, 0).getTime();
      const startMidnight = draftStart ? new Date(draftStart.getFullYear(), draftStart.getMonth(), draftStart.getDate()).getTime() : null;
      const endMidnight = draftEnd ? new Date(draftEnd.getFullYear(), draftEnd.getMonth(), draftEnd.getDate()).getTime() : null;
      const hoverMidnight = hoverDate && draftStart && !draftEnd ? new Date(hoverDate.getFullYear(), hoverDate.getMonth(), hoverDate.getDate()).getTime() : null;

      const isStart = startMidnight === cellMidnight;
      const isEnd = endMidnight === cellMidnight;
      const isSelected = isStart || isEnd;
      const endpointLabel = isStart
        ? 'selected start date'
        : isEnd
          ? 'selected end date'
          : label === 'From'
            ? 'start date calendar'
            : 'end date calendar';
      const accessibleDateLabel = `${MONTH_NAMES[cellDate.getMonth()]} ${day}, ${cellDate.getFullYear()}, ${endpointLabel}`;
      const isInRange =
        (startMidnight && endMidnight && cellMidnight > startMidnight && cellMidnight < endMidnight) ||
        (startMidnight && hoverMidnight && hoverMidnight > startMidnight && cellMidnight > startMidnight && cellMidnight <= hoverMidnight);

      let cellStyle = 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-750 rounded-lg';
      if (isStart || isEnd) {
        cellStyle = 'bg-blue-600 !text-white font-bold rounded-lg shadow-2xs';
      } else if (isInRange) {
        cellStyle = 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-none';
      }

      cells.push(
        <button
          key={`curr-${cellDate.getTime()}`}
          type="button"
          onClick={() => handleDayClick(cellDate)}
          onMouseEnter={() => draftStart && !draftEnd && setHoverDate(cellDate)}
          aria-label={accessibleDateLabel}
          aria-pressed={isSelected}
          className={`h-8 w-8 flex items-center justify-center text-xs font-medium transition-colors cursor-pointer ${cellStyle}`}
        >
          {day}
        </button>
      );
    }

    // Next month filler days to complete row (up to multiple of 7)
    const remainingDays = 7 - (cells.length % 7);
    if (remainingDays < 7) {
      for (let i = 1; i <= remainingDays; i++) {
        cells.push(
          <div
            key={`next-${i}`}
            className="h-8 w-8 flex items-center justify-center text-xs text-gray-300 dark:text-gray-600 select-none"
          >
            {i}
          </div>
        );
      }
    }

    return (
      <div className="flex-1 min-w-[240px]">
        <div className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 mb-2">
          {label}
        </div>

        {/* Month & Year Controls */}
        <div className="flex items-center gap-2 mb-3">
          <select
            value={month}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="text-xs font-semibold text-gray-800 dark:text-gray-100 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="text-xs font-semibold text-gray-800 dark:text-gray-100 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {/* Weekday Labels (S M T W T F S) */}
        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
            <div
              key={`${label}-weekday-${idx}`}
              className="h-6 w-8 flex items-center justify-center text-[11px] font-semibold text-gray-400 dark:text-gray-500 select-none"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Day Grid */}
        <div className="grid grid-cols-7 gap-1">{cells}</div>
      </div>
    );
  };

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Keyboard Escape listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in duration-150"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label="Select Date Range"
    >
      <div
        ref={containerRef}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl p-5 md:p-6 w-full max-w-[760px] max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-150 relative ${className}`}
      >
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title="Close dialog"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col md:flex-row gap-6">
          {/* Left Column: Preset Sidebar */}
          <div className="w-full md:w-44 shrink-0 border-b md:border-b-0 md:border-r border-gray-100 dark:border-gray-800 pr-0 md:pr-4 space-y-1">
            {PRESETS.map((p) => {
              const isSelected = activePreset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSelectPreset(p.key);
                  }}
                  className={`w-full text-left flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-blue-600 dark:text-blue-400 font-bold bg-blue-50/80 dark:bg-blue-950/40'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/60'
                  }`}
                >
                  <span>{p.label}</span>
                  {isSelected && (
                    <ChevronRight className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[2.5]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Column: Top Bar + Dual Calendars */}
          <div className="flex-1 flex flex-col justify-between">
            <div>
              {/* Top Bar: Formatted Date Range Box + Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100 dark:border-gray-800 pr-8">
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-gray-800 dark:text-gray-100 shadow-2xs">
                  <CalendarIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>
                    {formatDateLabel(draftStart)} — {formatDateLabel(draftEnd)}
                  </span>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={onClear}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 underline underline-offset-2 cursor-pointer transition-colors"
                  >
                    Clear filters
                  </button>

                  <button
                    type="button"
                    onClick={onCancel}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={!draftStart || !draftEnd}
                    onClick={() => {
                      if (draftStart && draftEnd) {
                        onApply([draftStart, draftEnd], activePreset);
                      }
                    }}
                    className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 !text-white shadow-2xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-95"
                  >
                    Apply
                  </button>
                </div>
              </div>

              {/* Dual Calendars */}
              <div className="flex flex-col sm:flex-row gap-6">
                {renderCalendar(fromYear, fromMonth, setFromMonth, setFromYear, 'From')}
                {renderCalendar(toYear, toMonth, setToMonth, setToYear, 'To')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
