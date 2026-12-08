import React, { ReactNode } from "react";
import Button from "@/components/ui/button/Button";

export type WorkspaceStateVariant =
  | "empty"
  | "error"
  | "restricted"
  | "setup"
  | "loading";

export interface WorkspaceStateProps {
  variant: WorkspaceStateVariant;
  /** 16px regular title (DS) */
  title: string;
  /** One sentence of help */
  description?: string;
  /** Primary action label */
  actionLabel?: string;
  onAction?: () => void;
  /** Custom illustration / glyph; defaults to thin line frame */
  illustration?: ReactNode;
  className?: string;
}

/**
 * In-region empty / error / restricted / setup / loading (DS WorkspaceState).
 * Never use as a whole-page block — keep scoped to the card/table region.
 */
const WorkspaceState: React.FC<WorkspaceStateProps> = ({
  variant,
  title,
  description,
  actionLabel,
  onAction,
  illustration,
  className = "",
}) => {
  if (variant === "loading") {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 py-10 px-4 ${className}`}
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div
          className="h-8 w-8 rounded-full border-2 border-[var(--ui-border-strong,#C9C9C9)] border-t-[var(--ui-accent,#0B5FD3)] animate-spin"
          aria-hidden
        />
        <p className="text-[13px] text-[var(--ui-text-sub,#444)]">{title || "Loading…"}</p>
      </div>
    );
  }

  const showErrorDisc = variant === "error";

  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-3 py-10 px-4 ${className}`}
      role={variant === "error" ? "alert" : "status"}
    >
      {illustration ?? (
        showErrorDisc ? (
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ui-negative-soft,#FDEDEE)] text-[var(--ui-negative,#BA0517)]"
            aria-hidden
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
              />
            </svg>
          </div>
        ) : (
          <div
            className="h-12 w-16 rounded-[var(--radius-md,4px)] border border-[var(--ui-border-strong,#C9C9C9)] bg-transparent"
            style={{ marginTop: "var(--space-8, 32px)" }}
            aria-hidden
          />
        )
      )}
      <h3 className="text-base font-normal text-[var(--ui-text,#181818)] m-0">{title}</h3>
      {description ? (
        <p className="text-[13px] leading-5 text-[var(--ui-text-sub,#444)] max-w-sm m-0">{description}</p>
      ) : null}
      {actionLabel && onAction ? (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
};

export default WorkspaceState;
