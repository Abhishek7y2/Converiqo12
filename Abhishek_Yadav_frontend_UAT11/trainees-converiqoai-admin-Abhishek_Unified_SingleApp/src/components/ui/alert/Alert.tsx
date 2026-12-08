import Link from "next/link";
import React from "react";

export type AlertVariant = "success" | "error" | "warning" | "info";

interface AlertProps {
  variant: AlertVariant;
  title: string;
  message: string;
  showLink?: boolean;
  linkHref?: string;
  linkText?: string;
  showCloseButton?: boolean;
  onClose?: () => void;
  /**
   * toast = floating (legacy AlertContext default).
   * inline = scoped in-card notice (DS Alert / ScopedNotice).
   */
  placement?: "toast" | "inline";
  /** Optional action control on the right (DS) */
  action?: React.ReactNode;
  className?: string;
}

const variantClasses: Record<
  AlertVariant,
  { container: string; icon: string }
> = {
  success: {
    container:
      "border-[var(--ui-positive,#2E844A)] bg-[var(--ui-positive-soft,#E6F4EA)]",
    icon: "text-[var(--ui-positive,#2E844A)] bg-[var(--ui-positive-soft,#E6F4EA)]",
  },
  error: {
    container:
      "border-[var(--ui-negative,#BA0517)] bg-[var(--ui-negative-soft,#FDEDEE)]",
    icon: "text-[var(--ui-negative,#BA0517)] bg-[var(--ui-negative-soft,#FDEDEE)]",
  },
  warning: {
    container:
      "border-[var(--ui-warning,#8C4B02)] bg-[var(--ui-warning-soft,#FEF1E1)]",
    icon: "text-[var(--ui-warning,#8C4B02)] bg-[var(--ui-warning-soft,#FEF1E1)]",
  },
  info: {
    container:
      "border-[var(--ui-info,#0B5FD3)] bg-[var(--ui-info-soft,#EEF4FF)]",
    icon: "text-[var(--ui-info,#0B5FD3)] bg-[var(--ui-info-soft,#EEF4FF)]",
  },
};

const icons: Record<AlertVariant, React.ReactNode> = {
  success: (
    <svg className="fill-current" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3.70186 12.0001C3.70186 7.41711 7.41711 3.70186 12.0001 3.70186C16.5831 3.70186 20.2984 7.41711 20.2984 12.0001C20.2984 16.5831 16.5831 20.2984 12.0001 20.2984C7.41711 20.2984 3.70186 16.5831 3.70186 12.0001ZM12.0001 1.90186C6.423 1.90186 1.90186 6.423 1.90186 12.0001C1.90186 17.5772 6.423 22.0984 12.0001 22.0984C17.5772 22.0984 22.0984 17.5772 22.0984 12.0001C22.0984 6.423 17.5772 1.90186 12.0001 1.90186ZM15.6197 10.7395C15.9712 10.388 15.9712 9.81819 15.6197 9.46672C15.2683 9.11525 14.6984 9.11525 14.347 9.46672L11.1894 12.6243L9.6533 11.0883C9.30183 10.7368 8.73198 10.7368 8.38051 11.0883C8.02904 11.4397 8.02904 12.0096 8.38051 12.3611L10.553 14.5335C10.7217 14.7023 10.9507 14.7971 11.1894 14.7971C11.428 14.7971 11.657 14.7023 11.8257 14.5335L15.6197 10.7395Z"
      />
    </svg>
  ),
  error: (
    <svg className="fill-current" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M20.3499 12.0004C20.3499 16.612 16.6115 20.3504 11.9999 20.3504C7.38832 20.3504 3.6499 16.612 3.6499 12.0004C3.6499 7.38881 7.38833 3.65039 11.9999 3.65039C16.6115 3.65039 20.3499 7.38881 20.3499 12.0004ZM11.9999 22.1504C17.6056 22.1504 22.1499 17.6061 22.1499 12.0004C22.1499 6.3947 17.6056 1.85039 11.9999 1.85039C6.39421 1.85039 1.8499 6.3947 1.8499 12.0004C1.8499 17.6061 6.39421 22.1504 11.9999 22.1504ZM13.0008 16.4753C13.0008 15.923 12.5531 15.4753 12.0008 15.4753L11.9998 15.4753C11.4475 15.4753 10.9998 15.923 10.9998 16.4753C10.9998 17.0276 11.4475 17.4753 11.9998 17.4753L12.0008 17.4753C12.5531 17.4753 13.0008 17.0276 13.0008 16.4753ZM11.9998 6.62898C12.414 6.62898 12.7498 6.96476 12.7498 7.37898L12.7498 13.0555C12.7498 13.4697 12.414 13.8055 11.9998 13.8055C11.5856 13.8055 11.2498 13.4697 11.2498 13.0555L11.2498 7.37898C11.2498 6.96476 11.5856 6.62898 11.9998 6.62898Z"
      />
    </svg>
  ),
  warning: (
    <svg className="fill-current" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3.6501 12.0001C3.6501 7.38852 7.38852 3.6501 12.0001 3.6501C16.6117 3.6501 20.3501 7.38852 20.3501 12.0001C20.3501 16.6117 16.6117 20.3501 12.0001 20.3501C7.38852 20.3501 3.6501 16.6117 3.6501 12.0001ZM12.0001 1.8501C6.39441 1.8501 1.8501 6.39441 1.8501 12.0001C1.8501 17.6058 6.39441 22.1501 12.0001 22.1501C17.6058 22.1501 22.1501 17.6058 22.1501 12.0001C22.1501 6.39441 17.6058 1.8501 12.0001 1.8501ZM10.9992 7.52517C10.9992 8.07746 11.4469 8.52517 11.9992 8.52517H12.0002C12.5525 8.52517 13.0002 8.07746 13.0002 7.52517C13.0002 6.97289 12.5525 6.52517 12.0002 6.52517H11.9992C11.4469 6.52517 10.9992 6.97289 10.9992 7.52517ZM12.0002 17.3715C11.586 17.3715 11.2502 17.0357 11.2502 16.6215V10.945C11.2502 10.5308 11.586 10.195 12.0002 10.195C12.4144 10.195 12.7502 10.5308 12.7502 10.945V16.6215C12.7502 17.0357 12.4144 17.3715 12.0002 17.3715Z"
      />
    </svg>
  ),
  info: (
    <svg className="fill-current" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3.6501 11.9996C3.6501 7.38803 7.38852 3.64961 12.0001 3.64961C16.6117 3.64961 20.3501 7.38803 20.3501 11.9996C20.3501 16.6112 16.6117 20.3496 12.0001 20.3496C7.38852 20.3496 3.6501 16.6112 3.6501 11.9996ZM12.0001 1.84961C6.39441 1.84961 1.8501 6.39392 1.8501 11.9996C1.8501 17.6053 6.39441 22.1496 12.0001 22.1496C17.6058 22.1496 22.1501 17.6053 22.1501 11.9996C22.1501 6.39392 17.6058 1.84961 12.0001 1.84961ZM10.9992 7.52468C10.9992 8.07697 11.4469 8.52468 11.9992 8.52468H12.0002C12.5525 8.52468 13.0002 8.07697 13.0002 7.52468C13.0002 6.9724 12.5525 6.52468 12.0002 6.52468H11.9992C11.4469 6.52468 10.9992 6.9724 10.9992 7.52468ZM12.0002 17.371C11.586 17.371 11.2502 17.0352 11.2502 16.621V10.9445C11.2502 10.5303 11.586 10.1945 12.0002 10.1945C12.4144 10.1945 12.7502 10.5303 12.7502 10.9445V16.621C12.7502 17.0352 12.4144 17.371 12.0002 17.371Z"
      />
    </svg>
  ),
};

const Alert: React.FC<AlertProps> = ({
  variant,
  title,
  message,
  showLink = false,
  linkHref = "#",
  linkText = "Learn more",
  showCloseButton = true,
  onClose,
  placement = "toast",
  action,
  className = "",
}) => {
  const styles = variantClasses[variant];
  const positionClass =
    placement === "toast"
      ? "fixed top-4 right-4 z-[999999] w-auto max-w-sm sm:right-6 md:right-8"
      : "relative w-full max-w-full";

  return (
    <div
      className={[
        positionClass,
        "rounded-[var(--radius-md,4px)] border p-3 shadow-[var(--ui-shadow-card)]",
        styles.container,
        className,
      ].join(" ")}
      role="alert"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="flex items-start gap-3">
        <div
          className={`shrink-0 flex h-5 w-5 items-center justify-center rounded-full ${styles.icon}`}
        >
          {icons[variant]}
        </div>

        <div className="flex-1 min-w-0">
          <h4 className="mb-0.5 text-[13px] font-semibold text-[var(--ui-text,#181818)]">{title}</h4>
          <p className="text-[13px] leading-5 text-[var(--ui-text-sub,#444)]">{message}</p>

          {showLink && (
            <Link
              href={linkHref}
              className="inline-block mt-2 text-[13px] font-medium text-[var(--ui-link,#0B5CAB)] underline hover:opacity-80"
            >
              {linkText}
            </Link>
          )}
        </div>

        {action && <div className="shrink-0 self-center">{action}</div>}

        {showCloseButton && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 -mt-0.5 -mr-0.5 p-1 rounded-[var(--radius-md,4px)] text-[var(--ui-text-faint,#6B6B6B)] hover:text-[var(--ui-text,#181818)] hover:bg-[var(--ui-surface-sub,#F3F3F3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]"
            aria-label="Close alert"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default Alert;
