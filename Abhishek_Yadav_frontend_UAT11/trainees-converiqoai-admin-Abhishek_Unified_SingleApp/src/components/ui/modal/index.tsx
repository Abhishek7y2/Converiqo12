"use client";
import React, { useRef, useEffect } from "react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
  showCloseButton?: boolean;
  isFullscreen?: boolean;
  position?: "center" | "bottom";
  /**
   * Panel max width in px. Default 590 preserves legacy layouts.
   * Pass 440 for DS Modal default; omit and use className for custom widths.
   */
  maxWidthPx?: number;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  className,
  showCloseButton = true,
  isFullscreen = false,
  position = "center",
  maxWidthPx = 590,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (isOpen) document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Focus first interactive control; restore focus on close (P9)
  useEffect(() => {
    if (!isOpen) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const node = modalRef.current;
    if (!node) return;
    const focusable = node.querySelector<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    (focusable || node).focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !modalRef.current) return;
      const items = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused.current?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const contentClasses = isFullscreen
    ? "w-full h-full"
    : "relative w-full rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#fff)] dark:bg-[var(--ui-surface,#0E1C33)] shadow-[var(--ui-shadow-4)]";

  const positionClasses = position === "bottom" ? "items-end pb-4" : "items-center";

  return (
    <div
      className={`fixed inset-0 flex justify-center overflow-y-auto modal z-99999 ${positionClasses}`}
      role="dialog"
      aria-modal="true"
    >
      {!isFullscreen && (
        <div
          className="fixed inset-0 h-full w-full"
          style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.42))" }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`${contentClasses} ${className ?? ""} outline-none`}
        style={!isFullscreen ? { maxWidth: maxWidthPx } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 z-999 flex h-9 w-9 items-center justify-center rounded-[var(--radius-md,4px)] bg-[var(--ui-surface-sub,#F3F3F3)] text-[var(--ui-text-faint,#6B6B6B)] transition-colors hover:text-[var(--ui-text,#181818)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)] sm:right-4 sm:top-4"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M6.04289 16.5413C5.65237 16.9318 5.65237 17.565 6.04289 17.9555C6.43342 18.346 7.06658 18.346 7.45711 17.9555L11.9987 13.4139L16.5408 17.956C16.9313 18.3466 17.5645 18.3466 17.955 17.956C18.3455 17.5655 18.3455 16.9323 17.955 16.5418L13.4129 11.9997L17.955 7.4576C18.3455 7.06707 18.3455 6.43391 17.955 6.04338C17.5645 5.65286 16.9313 5.65286 16.5408 6.04338L11.9987 10.5855L7.45711 6.0439C7.06658 5.65338 6.43342 5.65338 6.04289 6.0439C5.65237 6.43442 5.65237 7.06759 6.04289 7.45811L10.5845 11.9997L6.04289 16.5413Z"
                fill="currentColor"
              />
            </svg>
          </button>
        )}
        <div className="p-[var(--space-6,24px)]">{children}</div>
      </div>
    </div>
  );
};
