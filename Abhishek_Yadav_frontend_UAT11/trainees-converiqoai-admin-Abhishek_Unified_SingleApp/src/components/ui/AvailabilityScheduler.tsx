"use client";

import React, { useCallback } from "react";

// Types
interface TimeSlot {
  start: string;
  end: string;
}

interface DaySchedule {
  is_open: boolean;
  slots: TimeSlot[];
}

interface WeeklySchedule {
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  sunday: DaySchedule;
  timezone: string;
}

interface AvailabilitySchedulerProps {
  value: WeeklySchedule;
  onChange: (schedule: WeeklySchedule) => void;
  disabled?: boolean;
}

const DAYS = [
  { key: "sunday", label: "Sunday" },
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
] as const;

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hour = Math.floor(i / 2);
  const minute = i % 2 === 0 ? "00" : "30";
  const hourStr = hour.toString().padStart(2, "0");
  const ampm = hour < 12 ? "AM" : "PM";
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return {
    value: `${hourStr}:${minute}`,
    label: `${displayHour}:${minute} ${ampm}`,
  };
});

// Common timezones for dropdown
const TIMEZONE_OPTIONS = [
  { value: "Asia/Kolkata", label: "India (IST) UTC+05:30" },
  { value: "America/New_York", label: "New York (EST/EDT) UTC-05:00" },
  { value: "America/Los_Angeles", label: "Los Angeles (PST/PDT) UTC-08:00" },
  { value: "America/Chicago", label: "Chicago (CST/CDT) UTC-06:00" },
  { value: "America/Denver", label: "Denver (MST/MDT) UTC-07:00" },
  { value: "Europe/London", label: "London (GMT/BST) UTC+00:00" },
  { value: "Europe/Paris", label: "Paris (CET/CEST) UTC+01:00" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST) UTC+01:00" },
  { value: "Asia/Dubai", label: "Dubai (GST) UTC+04:00" },
  { value: "Asia/Singapore", label: "Singapore (SGT) UTC+08:00" },
  { value: "Asia/Tokyo", label: "Tokyo (JST) UTC+09:00" },
  { value: "Asia/Shanghai", label: "Shanghai (CST) UTC+08:00" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT) UTC+10:00" },
  { value: "Pacific/Auckland", label: "Auckland (NZST/NZDT) UTC+12:00" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
];

const DEFAULT_DAY_SCHEDULE: DaySchedule = {
  is_open: false,
  slots: [],
};

const DEFAULT_SLOT: TimeSlot = {
  start: "09:00",
  end: "17:00",
};

export const getDefaultWeeklySchedule = (): WeeklySchedule => ({
  monday: { is_open: true, slots: [{ ...DEFAULT_SLOT }] },
  tuesday: { is_open: true, slots: [{ ...DEFAULT_SLOT }] },
  wednesday: { is_open: true, slots: [{ ...DEFAULT_SLOT }] },
  thursday: { is_open: true, slots: [{ ...DEFAULT_SLOT }] },
  friday: { is_open: true, slots: [{ ...DEFAULT_SLOT }] },
  saturday: { ...DEFAULT_DAY_SCHEDULE },
  sunday: { ...DEFAULT_DAY_SCHEDULE },
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

export default function AvailabilityScheduler({
  value,
  onChange,
  disabled = false,
}: AvailabilitySchedulerProps) {
  const handleToggleDay = useCallback(
    (dayKey: string) => {
      const currentDay = value[dayKey as keyof WeeklySchedule] as DaySchedule;
      const newIsOpen = !currentDay.is_open;

      onChange({
        ...value,
        [dayKey]: {
          is_open: newIsOpen,
          slots: newIsOpen && currentDay.slots.length === 0 
            ? [{ ...DEFAULT_SLOT }] 
            : currentDay.slots,
        },
      });
    },
    [value, onChange]
  );

  const handleSlotChange = useCallback(
    (dayKey: string, slotIndex: number, field: "start" | "end", newValue: string) => {
      const currentDay = value[dayKey as keyof WeeklySchedule] as DaySchedule;
      const newSlots = [...currentDay.slots];
      newSlots[slotIndex] = { ...newSlots[slotIndex], [field]: newValue };

      onChange({
        ...value,
        [dayKey]: {
          ...currentDay,
          slots: newSlots,
        },
      });
    },
    [value, onChange]
  );

  const handleAddSlot = useCallback(
    (dayKey: string) => {
      const currentDay = value[dayKey as keyof WeeklySchedule] as DaySchedule;
      const lastSlot = currentDay.slots[currentDay.slots.length - 1];
      
      // Default new slot starts 2 hours after last slot ends
      const newStart = lastSlot ? lastSlot.end : "12:00";
      const newEnd = "21:00";

      onChange({
        ...value,
        [dayKey]: {
          ...currentDay,
          slots: [...currentDay.slots, { start: newStart, end: newEnd }],
        },
      });
    },
    [value, onChange]
  );

  const handleRemoveSlot = useCallback(
    (dayKey: string, slotIndex: number) => {
      const currentDay = value[dayKey as keyof WeeklySchedule] as DaySchedule;
      const newSlots = currentDay.slots.filter((_, i) => i !== slotIndex);

      onChange({
        ...value,
        [dayKey]: {
          ...currentDay,
          slots: newSlots,
        },
      });
    },
    [value, onChange]
  );

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        Availability Hours
      </h3>

      <div className="space-y-3">
        {DAYS.map(({ key, label }) => {
          const daySchedule = value[key as keyof WeeklySchedule] as DaySchedule;

          return (
            <div key={key} className="flex items-start gap-4 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
              {/* Day Label */}
              <div className="w-24 shrink-0 pt-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {label}
                </span>
              </div>

              {/* Toggle */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleToggleDay(key)}
                  className={`relative w-11 h-6 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                    daySchedule.is_open
                      ? "bg-blue-600"
                      : "bg-gray-300 dark:bg-gray-600"
                  } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                      daySchedule.is_open ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-500 dark:text-gray-400 w-12">
                  {daySchedule.is_open ? "Open" : "Closed"}
                </span>
              </div>

              {/* Time Slots */}
              <div className="flex-1">
                {daySchedule.is_open ? (
                  <div className="space-y-2">
                    {daySchedule.slots.map((slot, slotIndex) => (
                      <div key={slotIndex} className="flex items-center gap-2">
                        <select
                          disabled={disabled}
                          value={slot.start}
                          onChange={(e) =>
                            handleSlotChange(key, slotIndex, "start", e.target.value)
                          }
                          className="text-sm border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-blue-500 focus:border-blue-500"
                        >
                          {TIME_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <span className="text-gray-400">-</span>

                        <select
                          disabled={disabled}
                          value={slot.end}
                          onChange={(e) =>
                            handleSlotChange(key, slotIndex, "end", e.target.value)
                          }
                          className="text-sm border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-blue-500 focus:border-blue-500"
                        >
                          {TIME_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        {slotIndex > 0 && (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => handleRemoveSlot(key, slotIndex)}
                            className="text-red-500 hover:text-red-700 p-1"
                            title="Remove slot"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleAddSlot(key)}
                      className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                      Add hours
                    </button>
                  </div>
                ) : (
                  <span className="text-sm text-gray-400 dark:text-gray-500 pt-2 block">
                    Not available
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Timezone Dropdown */}
      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Timezone
        </label>
        <select
          disabled={disabled}
          value={value.timezone}
          onChange={(e) => onChange({ ...value, timezone: e.target.value })}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-blue-500 focus:border-blue-500"
        >
          {TIMEZONE_OPTIONS.map((tz) => (
            <option key={tz.value} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
