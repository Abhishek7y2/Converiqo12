"use client";
import React, { useEffect, useState, useRef } from "react";
import { Download, RefreshCw, Upload, X } from "lucide-react";
import flatpickr from "flatpickr";
import "flatpickr/dist/flatpickr.min.css";
import Button from "@/components/ui/button/Button";
import ImportResultPreview, {
  type ImportResultSummary,
} from "@/components/crm/ImportResultPreview";

/** Shared ActionBar button styles — colors come from Global Branding CSS variables */
const BTN_SECONDARY =
  "btn-brand-secondary inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors";
const BTN_PRIMARY =
  "btn-brand-primary inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-semibold transition-colors";
const BTN_PRIMARY_COMPACT =
  "bg-brand-accent inline-flex items-center justify-center gap-1 rounded-md text-[11px] font-semibold text-white hover:opacity-90 transition-opacity";
const ACCEPTED_UPLOAD_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;

// Inlined DateRangePicker component
type LocalDateRange = [Date | null, Date | null];
type DateRangePickerProps = {
  value?: LocalDateRange;
  onChange?: (dates: LocalDateRange) => void;
  onClose?: () => void;
};

// Helper function to format date in local timezone (YYYY-MM-DD)
const formatLocalDate = (date: Date | null): string => {
  if (!date || !(date instanceof Date)) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  value = [null, null],
  onChange,
  onClose,
}) => {
  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);
  const [startDate, setStartDate] = useState<Date | null>(value?.[0] || null);
  const [endDate, setEndDate] = useState<Date | null>(value?.[1] || null);
  useEffect(() => {
    if (!startInputRef.current || !endInputRef.current) return;
    const startPicker = flatpickr(startInputRef.current, {
      dateFormat: "Y-m-d",
      disableMobile: true,
      clickOpens: true,
      allowInput: false,
      appendTo: document.body,
      closeOnSelect: false,
      static: true,
      onReady: (_selectedDates, _dateStr, instance) => {
        if (instance?.calendarContainer) {
          (instance.calendarContainer as HTMLElement).style.zIndex = "99999";
        }
      },
      onChange: (selectedDates) => {
        const newStartDate = selectedDates[0] || null;
        setStartDate(newStartDate);
        if (onChange) onChange([newStartDate, endDate || null]);
      },
    });
    const endPicker = flatpickr(endInputRef.current, {
      dateFormat: "Y-m-d",
      disableMobile: true,
      clickOpens: true,
      allowInput: false,
      appendTo: document.body,
      closeOnSelect: false,
      static: true,
      onReady: (_selectedDates, _dateStr, instance) => {
        if (instance?.calendarContainer) {
          (instance.calendarContainer as HTMLElement).style.zIndex = "99999";
        }
      },
      onChange: (selectedDates) => {
        const newEndDate = selectedDates[0] || null;
        setEndDate(newEndDate);
        if (onChange) onChange([startDate || null, newEndDate]);
      },
    });
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
     
      // Don't close if clicking inside the date range picker container
      if (target.closest("#date-range-picker")) return;
     
      // Don't close if clicking on any flatpickr calendar elements
      if (target.closest(".flatpickr-calendar")) return;
     
      // Don't close if clicking on flatpickr specific elements
      if (
        target.closest(".flatpickr-day") ||
        target.closest(".flatpickr-month") ||
        target.closest(".flatpickr-weekday") ||
        target.closest(".flatpickr-current-month") ||
        target.closest(".flatpickr-months") ||
        target.closest(".flatpickr-prev-month") ||
        target.closest(".flatpickr-next-month") ||
        target.closest(".flatpickr-year") ||
        target.closest(".flatpickr-current-year") ||
        target.closest(".flatpickr-time") ||
        target.closest(".flatpickr-hour") ||
        target.closest(".flatpickr-minute") ||
        target.closest(".flatpickr-second") ||
        target.closest(".flatpickr-am-pm")
      ) return;
     
      // Don't close if clicking on select elements
      if (target.closest("select")) return;
     
      // Don't close if clicking on buttons or inputs
      if (target.closest("button") || target.closest("input")) return;
     
      // Close the popover
      if (onClose) onClose();
    };
    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 200);
    return () => {
      clearTimeout(timeoutId);
      startPicker.destroy();
      endPicker.destroy();
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onChange, onClose, startDate, endDate]);
  useEffect(() => {
    setStartDate(value?.[0] || null);
    setEndDate(value?.[1] || null);
  }, [value]);
  return (
    <div id="date-range-picker" className="flex flex-col items-stretch gap-2 w-full">
      <div className="relative w-full">
        <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none">
          <svg className="w-4 h-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20">
            <path d="M20 4a2 2 0 0 0-2-2h-2V1a1 1 0 0 0-2 0v1h-3V1a1 1 0 0 0-2 0v1H6V1a1 1 0 0 0-2 0v1H2a2 2 0 0 0-2 2v2h20V4ZM0 18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8H0v10Zm5-8h10a1 1 0 0 1 0 2H5a1 1 0 0 1 0-2Z" />
          </svg>
        </div>
        <input
          ref={startInputRef}
          type="text"
          value={formatLocalDate(startDate)}
          className="bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full ps-8 p-1.5 cursor-pointer"
          placeholder="Start date"
          readOnly
          aria-label="Start date"
        />
      </div>
      <span className="text-gray-500 text-sm text-center">to</span>
      <div className="relative w-full">
        <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none">
          <svg className="w-4 h-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20">
            <path d="M20 4a2 2 0 0 0-2-2h-2V1a1 1 0 0 0-2 0v1h-3V1a1 1 0 0 0-2 0v1H6V1a1 1 0 0 0-2 0v1H2a2 2 0 0 0-2 2v2h20V4ZM0 18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8H0v10Zm5-8h10a1 1 0 0 1 0 2H5a1 1 0 0 1 0-2Z" />
          </svg>
        </div>
        <input
          ref={endInputRef}
          type="text"
          value={formatLocalDate(endDate)}
          className="bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full ps-8 p-1.5 cursor-pointer"
          placeholder="End date"
          readOnly
          aria-label="End date"
        />
      </div>
    </div>
  );
};

/** Optional structured result — when returned, modal stays open and shows in-box preview */
export type UploadModalResult = ImportResultSummary;

// Upload Modal Component
type UploadModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (file: File) => void | UploadModalResult | Promise<void | UploadModalResult>;
  onDownloadTemplate: (format: "excel" | "csv") => void;
  /** Optional copy overrides for domain-specific modules */
  subtitle?: string;
  uploadHint?: string;
  downloadHint?: string;
  isRefreshing?: boolean;
};

const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  onUpload,
  onDownloadTemplate,
  subtitle = "Download templates or upload data files",
  uploadHint = "Upload your data file",
  downloadHint = "Get the standardized template to ensure your uploads are formatted correctly",
}) => {
  const inputUniqueId = React.useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [downloadFormat, setDownloadFormat] = useState<"excel" | "csv">("excel");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [importResult, setImportResult] = useState<UploadModalResult | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setDragActive(false);
      setUploading(false);
      setLocalError("");
      setImportResult(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [isOpen]);

  const resetForAnotherFile = () => {
    setSelectedFile(null);
    setLocalError("");
    setImportResult(null);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const isAllowedFile = (file: File) => {
    const fileName = file.name.toLowerCase();
    return ACCEPTED_UPLOAD_EXTENSIONS.some((extension) => fileName.endsWith(extension));
  };

  const pickFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!isAllowedFile(file)) {
      setLocalError("Only Excel (.xlsx, .xls) and CSV (.csv) files are supported");
      setSelectedFile(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setLocalError("File size must be less than 10MB");
      setSelectedFile(null);
      return;
    }
    setLocalError("");
    setImportResult(null);
    setSelectedFile(file);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    pickFile(event.target.files?.[0]);
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    pickFile(event.dataTransfer.files?.[0]);
  };

  const handleUploadClick = async () => {
    if (!selectedFile || uploading) return;
    setUploading(true);
    setLocalError("");
    setImportResult(null);
    try {
      const outcome = await Promise.resolve(onUpload(selectedFile));
      if (outcome && typeof outcome === "object" && Array.isArray(outcome.errors)) {
        // Structured result → keep modal open with in-box preview
        setImportResult(outcome);
        setUploading(false);
        return;
      }
      // Legacy handlers (void) → close on success
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setLocalError(message);
      // If caller attached a result via thrown Error with preview — still show local error
      setUploading(false);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDownloadTemplate = () => {
    if (onDownloadTemplate) {
      onDownloadTemplate(downloadFormat);
    }
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && !uploading) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const formatChip = (value: "excel" | "csv", label: string) => {
    const active = downloadFormat === value;
    return (
      <button
        key={value}
        type="button"
        onClick={() => setDownloadFormat(value)}
        aria-pressed={active}
        className={[
          "h-[var(--control-height,32px)] flex-1 rounded-[var(--radius-md,4px)] border px-3 text-[13px] transition-colors",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
          active
            ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent-soft,#EEF4FF)] font-semibold text-[var(--ui-accent,#0B5FD3)]"
            : "border-[var(--ui-border-strong,#C9C9C9)] bg-[var(--ui-surface,#fff)] text-[var(--ui-text,#181818)] hover:bg-[var(--ui-surface-sub,#F3F3F3)]",
        ].join(" ")}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.42))" }}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)] shadow-[var(--ui-shadow-4)] dark:bg-[var(--ui-surface,#0E1C33)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — clean surface, no saturated bar */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--ui-border,#E5E5E5)] px-[var(--space-5,20px)] py-4">
          <div className="min-w-0 pr-2">
            <h2
              id="upload-modal-title"
              className="t-section m-0 font-semibold text-[var(--ui-text,#181818)] dark:text-[var(--ui-text,#E7ECF1)]"
            >
              Import data
            </h2>
            <p className="t-caption m-0 mt-1 text-[var(--ui-text-sub,#444)]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => !uploading && onClose()}
            disabled={uploading}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md,4px)] text-[var(--ui-text-faint,#6B6B6B)] transition-colors hover:bg-[var(--ui-surface-sub,#F3F3F3)] hover:text-[var(--ui-text,#181818)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)] disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-[var(--space-5,20px)] py-4">
          {importResult ? (
            <div className="flex flex-col gap-3">
              <p className="t-caption m-0 text-[var(--ui-text-sub,#444)]">
                {importResult.errors.length > 0
                  ? importResult.inserted > 0
                    ? "Valid rows were imported. Review issues below — fix the file and upload again, or keep what was imported."
                    : "Nothing was imported. Review the issues below, fix the file, then upload again."
                  : "Import finished with no row issues. You can upload another file or close."}
              </p>
              <ImportResultPreview
                title="Import preview"
                result={importResult}
                onDismiss={resetForAnotherFile}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Download template */}
              <section className="flex flex-col gap-3 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)] p-4 dark:bg-[var(--ui-surface,#0E1C33)]">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md,4px)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)]">
                    <Download className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h3 className="m-0 text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[var(--ui-text,#E7ECF1)]">
                      Download template
                    </h3>
                    <p className="t-caption m-0 mt-0.5 text-[var(--ui-text-sub,#444)]">{downloadHint}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-semibold text-[var(--ui-text,#181818)]">Format</span>
                  <div className="flex gap-2" role="group" aria-label="Template format">
                    {formatChip("excel", "Excel (.xlsx)")}
                    {formatChip("csv", "CSV (.csv)")}
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  onClick={handleDownloadTemplate}
                  startIcon={<Download className="h-3.5 w-3.5" />}
                >
                  Download template
                </Button>
                <p className="t-caption m-0 text-[var(--ui-text-faint,#6B6B6B)]">
                  Columns match the import schema
                </p>
              </section>

              {/* Upload file */}
              <section className="flex flex-col gap-3 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)] p-4 dark:bg-[var(--ui-surface,#0E1C33)]">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md,4px)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)]">
                    <Upload className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h3 className="m-0 text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[var(--ui-text,#E7ECF1)]">
                      Upload file
                    </h3>
                    <p className="t-caption m-0 mt-0.5 text-[var(--ui-text-sub,#444)]">{uploadHint}</p>
                  </div>
                </div>

                <label
                  htmlFor={inputUniqueId}
                  role="button"
                  tabIndex={0}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(false);
                  }}
                  onDrop={handleDrop}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={[
                    "flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-[var(--radius-md,4px)] border border-dashed px-3 py-5 text-center transition-colors",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
                    dragActive
                      ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent-soft,#EEF4FF)]"
                      : selectedFile
                        ? "border-[var(--ui-positive,#2E844A)] bg-[var(--ui-positive-soft,#E6F4EA)]"
                        : "border-[var(--ui-border-strong,#C9C9C9)] bg-[var(--ui-surface-sub,#F3F3F3)] hover:border-[var(--ui-accent,#0B5FD3)]",
                  ].join(" ")}
                  aria-label="Upload file by clicking or dragging and dropping"
                >
                  <input
                    ref={fileInputRef}
                    id={inputUniqueId}
                    accept={ACCEPTED_UPLOAD_EXTENSIONS.join(",")}
                    className="hidden"
                    type="file"
                    onChange={handleFileSelect}
                  />
                  <Upload
                    className={`mb-2 h-5 w-5 ${
                      selectedFile
                        ? "text-[var(--ui-positive,#2E844A)]"
                        : "text-[var(--ui-text-faint,#6B6B6B)]"
                    }`}
                    aria-hidden
                  />
                  {selectedFile ? (
                    <>
                      <p className="m-0 break-all text-[13px] font-semibold text-[var(--ui-positive,#2E844A)]">
                        {selectedFile.name}
                      </p>
                      <p className="t-caption m-0 mt-1 text-[var(--ui-text-sub,#444)]">
                        {(selectedFile.size / 1024).toFixed(1)} KB — click to choose another file
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="m-0 text-[13px] font-semibold text-[var(--ui-text,#181818)]">
                        Drag and drop file here
                      </p>
                      <p className="t-caption m-0 mt-1 text-[var(--ui-text-sub,#444)]">
                        or{" "}
                        <span className="font-semibold text-[var(--ui-accent,#0B5FD3)]">browse</span>
                      </p>
                      <p className="t-caption m-0 mt-2 text-[var(--ui-text-faint,#6B6B6B)]">
                        .xlsx, .xls, .csv · max 10 MB
                      </p>
                    </>
                  )}
                </label>

                {localError ? (
                  <p className="m-0 text-xs text-[var(--ui-negative,#BA0517)]" role="alert">
                    {localError}
                  </p>
                ) : null}

                <Button
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={handleUploadClick}
                  disabled={!selectedFile || uploading}
                  startIcon={<Upload className="h-3.5 w-3.5" />}
                >
                  {uploading ? "Uploading…" : "Upload file"}
                </Button>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] px-[var(--space-5,20px)] py-3 dark:bg-[var(--ui-surface-sub,#13243F)]">
          {importResult ? (
            <>
              <Button variant="secondary" size="md" onClick={resetForAnotherFile}>
                {importResult.errors.length > 0 ? "Fix & upload again" : "Upload another"}
              </Button>
              <Button variant="primary" size="md" onClick={onClose}>
                {importResult.inserted > 0 ? "Done — keep imported" : "Close"}
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="md" onClick={onClose} disabled={uploading}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

type ActionBarProps = {
  filterQuery: string;
  setFilterQuery: (v: string) => void;
 
  showFilterField: boolean;
  setShowFilterField: (v: boolean) => void;

 

 

 

 

 

 

 

  filterField: string;
  setFilterField: (v: string) => void;

 

 

 

 

 

 

 

  timelineFilter: string;
  setTimelineFilter: (v: string) => void;

 

 

 

 

 

 

 

  pendingCustomRange: [Date | null, Date | null];
  setPendingCustomRange: (v: [Date | null, Date | null]) => void;

 

 

 

 

 

 

 

  showCustomPopover: boolean;
  setShowCustomPopover: (v: boolean) => void;

 

 

 

 

 

 

 

  downloadMenuOpen: boolean;
  setDownloadMenuOpen: (v: boolean) => void;
  downloadMenuRef: React.RefObject<HTMLDivElement | null>;
  mobileDownloadMenuOpen: boolean;
  setMobileDownloadMenuOpen: (v: boolean) => void;
  mobileDownloadMenuRef: React.RefObject<HTMLDivElement | null>;
  customPopoverRef: React.RefObject<HTMLDivElement | null>;

 

 

 

 

 

 

 

  handleExport: (type?: "excel" | "csv") => void;
  onRefresh: () => void;
  onCreate: () => void;
  onUpload?: (file: File) => void | UploadModalResult | Promise<void | UploadModalResult>;
  onDownloadTemplate?: (format: "excel" | "csv") => void;
  onChange?: () => void;
  onDelete?: () => void;
  selectedIds?: (string | number)[];
  searchPlaceholder?: string;
  filterOptions?: { value: string; label: string }[];

 

 

 

 

 

 

 

  // Visibility flags (default true)
  showSearchInput?: boolean;
  showFilterToggle?: boolean;
  showFilterSelector?: boolean; // "Filter by Name" selector
  showTimelineSelector?: boolean; // timeline select & custom date
  showDownloadButton?: boolean;
  showRefreshButton?: boolean;
  showCreateButton?: boolean;
  showUploadButton?: boolean;
  showChangeButton?: boolean;
  /** Optional enterprise button labels (defaults preserve existing ActionBar copy). */
  changeStatusLabel?: string;
  uploadLabel?: string;
  downloadLabel?: string;
  refreshLabel?: string;
  createLabel?: string;
  /** Shown when leads are selected (soft-archive / delete). Defaults to Delete. */
  deleteLabel?: string;
  /** Optional Import modal copy overrides */
  uploadModalSubtitle?: string;
  uploadHint?: string;
  downloadHint?: string;
  isRefreshing?: boolean;
};
export const ActionBar: React.FC<ActionBarProps> = ({
  filterQuery,
  setFilterQuery,
  showFilterField,
  setShowFilterField,
  filterField,
  setFilterField,
  timelineFilter,
  setTimelineFilter,
  pendingCustomRange,
  setPendingCustomRange,
  showCustomPopover,
  setShowCustomPopover,
  downloadMenuOpen,
  setDownloadMenuOpen,
  downloadMenuRef,
  mobileDownloadMenuOpen,
  setMobileDownloadMenuOpen,
  mobileDownloadMenuRef,
  customPopoverRef,
  handleExport,
  onRefresh,
  onCreate,
  onUpload,
  onDownloadTemplate,
  onChange,
  onDelete,
  selectedIds = [],
  searchPlaceholder = "Search",
  filterOptions = [
    { value: "name", label: "Filter by Name" },
    { value: "email", label: "Filter by Email" },
    { value: "phone", label: "Filter by Mobile" },
  ],
  showSearchInput = true,
  showFilterToggle = true,
  showFilterSelector = true,
  showTimelineSelector = true,
  showDownloadButton = true,
  showRefreshButton = true,
  showCreateButton = true,
  showUploadButton = true,
  showChangeButton = false,
  changeStatusLabel = "Change status",
  uploadLabel = "Upload",
  downloadLabel = "Download",
  refreshLabel = "Refresh",
  createLabel = "Create",
  deleteLabel = "Delete",
  uploadModalSubtitle,
  uploadHint,
  downloadHint,
  isRefreshing = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);
  
  // Check if any leads are selected
  const hasSelectedLeads = selectedIds && selectedIds.length > 0;
  
  const filtersActive = Boolean(
    (filterQuery && filterQuery.trim() !== "") ||
    (timelineFilter && timelineFilter !== "" && timelineFilter !== "all") ||
    (pendingCustomRange && (pendingCustomRange[0] || pendingCustomRange[1])) ||
    (filterField && filterField !== "all")
  );

  // Handle click outside filter popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      
      // Don't close if clicking inside the filter popover
      if (filterPopoverRef.current && filterPopoverRef.current.contains(target)) return;
      
      // Don't close if clicking on the Filters button
      if (target.closest('button[aria-label="Toggle filters"]')) return;
      
      // Don't close if clicking on flatpickr calendar elements
      if (target.closest(".flatpickr-calendar")) return;
      
      // Don't close if clicking on select elements
      if (target.closest("select")) return;
      
      // Close the popover
      if (showFilterField) {
        setShowFilterField(false);
      }
    };

    if (showFilterField) {
      // Small delay to avoid immediate closure when opening
      const timeoutId = setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside);
      }, 100);
      
      return () => {
        clearTimeout(timeoutId);
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [showFilterField, setShowFilterField]);

 

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onUpload) {
      onUpload(file);
    }
    // Reset the input value so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadButtonClick = () => {
    if (onUpload) {
      setUploadModalOpen(true);
    } else {
      // Fallback to direct file input if no onUpload handler
      fileInputRef.current?.click();
    }
  };
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow p-2.5 sm:p-3 mb-3 sm:mb-4 w-full min-w-0 max-w-full overflow-visible">
      {/* Mobile */}
      <div className="block sm:hidden">
        {showSearchInput && (
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          className="w-full border px-3 py-2 rounded-md text-sm dark:bg-gray-800 dark:text-white dark:border-gray-700 mb-4"
            aria-label="Search"
        />
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {showFilterToggle && (
          <button
              className={`${BTN_SECONDARY} h-[44px] px-2 w-full`}
            type="button"
            onClick={() => {
              if (filtersActive) {
                setFilterQuery("");
                setTimelineFilter("");
                setPendingCustomRange([null, null]);
                setShowCustomPopover(false);
                setShowFilterField(false);
                if (filterOptions && filterOptions.length > 0) setFilterField(filterOptions[0].value);
              } else {
                setShowFilterField(!showFilterField);
              }
            }}
            title="Filters"
              aria-expanded={showFilterField}
              aria-label="Toggle filters"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              className="w-5 h-5"
            >
              {/* Border / outline stays constant */}
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                stroke="currentColor"
                fill="none"
                className="text-gray-400 dark:text-gray-500"
                d="M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 .8 1.6l-5.6 7.47A2 2 0 0 0 15 14.13V19a1 1 0 0 1-1.45.89l-4-2A1 1 0 0 1 9 17v-2.87a2 2 0 0 0-.2-.93L3.2 5.6A1 1 0 0 1 3 4z"
              />
              {/* Inner fill changes with active filters */}
              <path
                stroke="none"
                fill={filtersActive ? 'currentColor' : 'none'}
                className={
                  filtersActive
                    ? 'text-gray-900 dark:text-gray-100'
                    : 'text-gray-400 dark:text-gray-500'
                }
                d="M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 .8 1.6l-5.6 7.47A2 2 0 0 0 15 14.13V19a1 1 0 0 1-1.45.89l-4-2A1 1 0 0 1 9 17v-2.87a2 2 0 0 0-.2-.93L3.2 5.6A1 1 0 0 1 3 4z"
              />
            </svg>
          </button>
          )}
          {/* Change button on mobile */}
          {showChangeButton && onChange && (
            <button
              onClick={onChange}
              className={`${BTN_SECONDARY} h-[44px] px-3 w-full`}
              title={changeStatusLabel}
              aria-label={changeStatusLabel}
            >
              {changeStatusLabel}
            </button>
          )}
          {/* Upload or Archive/Delete button on mobile */}
          {hasSelectedLeads && onDelete ? (
            <button
              onClick={onDelete}
              className={`${BTN_SECONDARY} h-[44px] px-3 w-full gap-1.5`}
              title={`${deleteLabel} selected leads`}
              aria-label={`${deleteLabel} selected leads`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
              <span className="truncate">{deleteLabel}</span>
            </button>
          ) : showUploadButton ? (
            <div className="relative">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
                id="mobile-file-upload"
              />
              <button
                onClick={handleUploadButtonClick}
                className={`${BTN_SECONDARY} h-[44px] px-2 w-full`}
                title={uploadLabel}
                aria-label={uploadLabel}
              >
                <Upload className="w-5 h-5" />
              </button>
            </div>
          ) : null}
          {/* Inline timeline select next to filter button on mobile */}
          {showFilterField && showTimelineSelector && (
            <select
             className={`${BTN_SECONDARY} flex-1 min-w-[160px] px-3 py-2 col-span-2`}
              value={timelineFilter}
              onChange={(e) => {
                const val = e.target.value;
                setTimelineFilter(val);
                setShowCustomPopover(val === "custom");
              }}
              aria-label="Select timeline"
            >
              <option value="">Select Timeline</option>
              <option value="all">All</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              {/* <option value="last12">Last 12 hours</option> */}
              <option value="thisweek">This week</option>
              <option value="thismonth">This month</option>
              {/* <option value="lastweek">Last week</option> */}
              {/* <option value="lastmonth">Last month</option> */}
              <option value="last30">Last 30 days</option>
              <option value="custom">Custom</option>
            </select>
          )}
          <div className="relative" ref={mobileDownloadMenuRef}>
            {showDownloadButton && (
            <button
              title="Export Data"
              onClick={() => setMobileDownloadMenuOpen(!mobileDownloadMenuOpen)}
                className={`${BTN_SECONDARY} h-[44px] px-2 w-full`}
                aria-haspopup="menu"
                aria-expanded={mobileDownloadMenuOpen}
            >
              <Download className="w-5 h-5" />
            </button>
            )}
            {mobileDownloadMenuOpen && (
              <div className="absolute right-0 mt-2 w-44 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-[9999]">
                <button onClick={() => handleExport("excel")} className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 rounded-t-md">Download as Excel</button>
                <button onClick={() => handleExport("csv")} className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 rounded-b-md">Download as CSV</button>
              </div>
            )}
          </div>
          {showRefreshButton && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className={`${BTN_SECONDARY} h-[44px] px-3 w-full disabled:opacity-60`}
            title={refreshLabel}
            aria-label={refreshLabel}
          >
            <RefreshCw className={`w-5 h-5 ${isRefreshing ? "animate-spin" : ""}`} />
          </button>
          )}
          {showCreateButton && (
          <button
            onClick={onCreate}
              className={`${BTN_PRIMARY} h-[44px] px-4 col-span-4`}
            title="Create"
              aria-label="Create"
          >
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
          </button>
          )}
        </div>

 

 

 

 

 

 

 

 

 

 

 

 

 

 

 

        {showFilterField && (
          <div className="mt-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-900 dark:text-white">Filters</p>
              <button
                type="button"
                className="text-[11px] font-medium text-brand-accent"
                onClick={() => {
                  setFilterQuery("");
                  setTimelineFilter("");
                  setPendingCustomRange([null, null]);
                  setShowCustomPopover(false);
                  if (filterOptions && filterOptions.length > 0) setFilterField(filterOptions[0].value);
                }}
              >
                Clear all
              </button>
            </div>
            {showFilterSelector && (
              <label className="block space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Filter by</span>
                <select
                  value={filterField}
                  onChange={(e) => setFilterField(e.target.value)}
                  className="w-full h-8 border border-gray-200 dark:border-gray-600 px-2 rounded-md text-xs bg-white dark:bg-gray-800 text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-[color:var(--brand-primary,#465fff)]/35"
                >
                  {filterOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label.replace(/^Filter by\s+/i, "")}</option>
                  ))}
                </select>
              </label>
            )}
            {showTimelineSelector && (
              <>
                <label className="block space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Timeline</span>
                  <select
                    className="w-full h-8 border border-gray-200 dark:border-gray-600 px-2 rounded-md text-xs bg-white dark:bg-gray-800 text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-[color:var(--brand-primary,#465fff)]/35"
                    value={timelineFilter || "all"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTimelineFilter(val);
                      setShowCustomPopover(val === "custom");
                    }}
                  >
                    <option value="all">All time</option>
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="thisweek">This week</option>
                    <option value="thismonth">This month</option>
                    <option value="last30">Last 30 days</option>
                    <option value="custom">Custom range</option>
                  </select>
                </label>
                {timelineFilter === "custom" && (
                  <div ref={customPopoverRef} className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-md p-2 space-y-2">
                    <DateRangePicker
                      value={pendingCustomRange}
                      onChange={setPendingCustomRange}
                      onClose={() => setShowCustomPopover(false)}
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        className="h-7 px-2.5 text-[11px] border border-gray-300 dark:border-gray-600 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
                        onClick={() => {
                          setPendingCustomRange([null, null]);
                          setTimelineFilter("");
                          setShowCustomPopover(false);
                        }}
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        className={`${BTN_PRIMARY_COMPACT} h-7 px-2.5`}
                        onClick={() => {
                          if (pendingCustomRange && pendingCustomRange[0] && pendingCustomRange[1]) {
                            if (timelineFilter !== "custom") setTimelineFilter("custom");
                            setShowCustomPopover(false);
                          }
                        }}
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
     {/* Desktop & tablet */}
      <div className="hidden sm:flex flex-col xl:flex-row flex-wrap items-stretch xl:items-center gap-3 md:gap-4 w-full min-w-0">
        <div className="flex items-center w-full xl:flex-[0_1_280px] lg:flex-[0_1_240px] md:flex-[0_1_220px] min-w-0 max-w-full xl:max-w-[300px] shrink">
          {showSearchInput && (
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            className="border px-4 py-2 rounded-md text-sm w-full min-w-0 dark:bg-gray-800 dark:text-white"
            aria-label="Search"
          />
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-start xl:justify-end w-full xl:flex-1 min-w-0">
          {showFilterToggle && (
          <div className="relative z-30">
            <button
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm whitespace-nowrap shrink-0 transition-colors ${
                showFilterField || filtersActive
                  ? "btn-brand-accent-soft"
                  : BTN_SECONDARY
              }`}
              type="button"
              onClick={() => {
              if (filtersActive && timelineFilter !== 'custom' && showFilterField) {
              setFilterQuery("");
              setTimelineFilter("");
              setPendingCustomRange([null, null]);
              setShowCustomPopover(false);
              setShowFilterField(false);
              if (filterOptions && filterOptions.length > 0) setFilterField(filterOptions[0].value);
            } else {
              setShowFilterField(!showFilterField);
            }
            }}
              aria-expanded={showFilterField}
              aria-label="Toggle filters"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                className="w-4 h-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  stroke="currentColor"
                  fill="none"
                  className="text-current"
                  d="M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 .8 1.6l-5.6 7.47A2 2 0 0 0 15 14.13V19a1 1 0 0 1-1.45.89l-4-2A1 1 0 0 1 9 17v-2.87a2 2 0 0 0-.2-.93L3.2 5.6A1 1 0 0 1 3 4z"
                />
              </svg>
              Filters
              {filtersActive && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-semibold text-white">
                  •
                </span>
              )}
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className={`w-3.5 h-3.5 transition-transform ${showFilterField ? "rotate-180" : ""}`}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
            </button>
            {showFilterField && (
              <div
                ref={filterPopoverRef}
                className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+4px)] z-[100] w-[min(calc(100vw-1.5rem),280px)] rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 shadow-lg"
              >
                <div className="flex items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-700 px-2.5 py-1.5">
                  <p className="text-xs font-semibold text-gray-900 dark:text-white">Filters</p>
                  <button
                    type="button"
                    className="text-[11px] font-medium text-brand-accent hover:underline disabled:opacity-40"
                    disabled={!filtersActive && !timelineFilter}
                    onClick={() => {
                      setFilterQuery("");
                      setTimelineFilter("");
                      setPendingCustomRange([null, null]);
                      setShowCustomPopover(false);
                      if (filterOptions && filterOptions.length > 0) setFilterField(filterOptions[0].value);
                    }}
                  >
                    Clear all
                  </button>
                </div>

                <div className="px-2.5 py-2 space-y-2 max-h-[min(280px,calc(100dvh-10rem))] overflow-y-auto overscroll-contain">
                  {showFilterSelector && (
                    <label className="block space-y-1">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Filter by
                      </span>
                      <select
                        value={filterField}
                        onChange={(e) => setFilterField(e.target.value)}
                        className="w-full h-8 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-xs text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-[color:var(--brand-primary,#465fff)]/35"
                      >
                        {filterOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label.replace(/^Filter by\s+/i, "").replace(/^Select\s+/i, "All ")}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {showTimelineSelector && (
                    <div className="space-y-1.5">
                      <label className="block space-y-1">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          Timeline
                        </span>
                        <select
                          value={timelineFilter || "all"}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTimelineFilter(val === "all" ? "all" : val);
                            setShowCustomPopover(val === "custom");
                          }}
                          className="w-full h-8 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-xs text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-[color:var(--brand-primary,#465fff)]/35"
                        >
                          <option value="all">All time</option>
                          <option value="today">Today</option>
                          <option value="yesterday">Yesterday</option>
                          <option value="thisweek">This week</option>
                          <option value="thismonth">This month</option>
                          <option value="last30">Last 30 days</option>
                          <option value="custom">Custom range</option>
                        </select>
                      </label>

                      {showCustomPopover && (
                        <div ref={customPopoverRef} className="rounded-md border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 p-2 space-y-2">
                          <DateRangePicker
                            value={pendingCustomRange}
                            onChange={setPendingCustomRange}
                            onClose={() => setShowCustomPopover(false)}
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              className="h-7 px-2.5 text-[11px] font-medium border border-gray-300 dark:border-gray-600 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
                              onClick={() => {
                                setPendingCustomRange([null, null]);
                                setTimelineFilter("");
                                setShowCustomPopover(false);
                              }}
                            >
                              Clear
                            </button>
                            <button
                              type="button"
                              className={`${BTN_PRIMARY_COMPACT} h-7 px-2.5`}
                              onClick={() => {
                                if (pendingCustomRange && pendingCustomRange[0] && pendingCustomRange[1]) {
                                  if (timelineFilter !== "custom") setTimelineFilter("custom");
                                  setShowCustomPopover(false);
                                }
                              }}
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-1.5 border-t border-gray-100 dark:border-gray-700 px-2.5 py-1.5">
                  <button
                    type="button"
                    className="h-7 px-2.5 text-[11px] font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md"
                    onClick={() => setShowFilterField(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={`${BTN_PRIMARY_COMPACT} h-7 px-3`}
                    onClick={() => setShowFilterField(false)}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
          )}
          {/* Change button on desktop */}
          {showChangeButton && onChange && (
            <button
              onClick={onChange}
              className={`${BTN_SECONDARY} gap-1 px-3 py-1.5`}
              title={changeStatusLabel}
              aria-label={changeStatusLabel}
            >
              {changeStatusLabel}
            </button>
          )}
          {/* Upload or Archive/Delete button on desktop */}
          {hasSelectedLeads && onDelete ? (
            <button
              onClick={onDelete}
              className={`${BTN_SECONDARY} gap-1.5 px-3 py-1.5`}
              title={`${deleteLabel} selected leads`}
              aria-label={`${deleteLabel} selected leads`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
              {deleteLabel}
            </button>
          ) : showUploadButton ? (
            <div className="relative">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
                id="desktop-file-upload"
              />
              <button
                onClick={handleUploadButtonClick}
                className={`${BTN_SECONDARY} gap-1 px-3 py-1.5`}
                title={uploadLabel}
                aria-label={uploadLabel}
              >
                <Upload className="w-4 h-4" />
                {uploadLabel}
              </button>
            </div>
          ) : null}
          {showDownloadButton && (
          <div className="relative" ref={downloadMenuRef}>
              <button title={downloadLabel} onClick={() => setDownloadMenuOpen(!downloadMenuOpen)} className={`${BTN_SECONDARY} px-3 py-1.5`} aria-haspopup="menu" aria-expanded={downloadMenuOpen}>
              <Download className="w-5 h-5" />
              {downloadLabel}
              <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
            </button>
            {downloadMenuOpen && (
              <div className="absolute right-0 mt-2 w-44 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-[9999]">
                <button onClick={() => handleExport("excel")} className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 rounded-t-md">Export as Excel</button>
                <button onClick={() => handleExport("csv")} className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 rounded-b-md">Export as CSV</button>
              </div>
            )}
          </div>
          )}
          {showRefreshButton && (
            <button onClick={onRefresh} disabled={isRefreshing} className={`${BTN_SECONDARY} gap-1 px-3 py-1.5 disabled:opacity-60`} aria-label={refreshLabel} title={refreshLabel}>
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            {refreshLabel}
          </button>
          )}
          {showCreateButton && (
            <button onClick={onCreate} className={`${BTN_PRIMARY} gap-1 px-6 py-2`} aria-label={createLabel} title={createLabel}>
            {createLabel}
          </button>
          )}
        </div>
      </div>
      
      {/* Upload Modal */}
      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUpload={onUpload || (() => {})}
        onDownloadTemplate={onDownloadTemplate || (() => {})}
        subtitle={uploadModalSubtitle}
        uploadHint={uploadHint}
        downloadHint={downloadHint}
      />
    </div>
  );
};
export default ActionBar;
