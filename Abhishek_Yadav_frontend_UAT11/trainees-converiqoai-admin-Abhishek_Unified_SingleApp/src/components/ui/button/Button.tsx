import React, { ReactNode, useId } from "react";

export interface ButtonProps {
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  /** primary/secondary honour BrandingContext when set; fallback to DS --ui-accent */
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  /** When disabled, shown under the button and linked via aria-describedby (DS) */
  disabledReason?: string;
  className?: string;
  type?: "button" | "submit" | "reset";
}

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-7 px-3 text-[13px] leading-5",
  md: "h-[var(--control-height,32px)] px-4 text-[13px] leading-5",
  lg: "h-10 px-5 text-[13px] leading-5",
};

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[var(--btn-primary-bg,var(--ui-accent,#0B5FD3))] text-[var(--btn-primary-fg,var(--ui-on-accent,#fff))] border border-[var(--btn-primary-hover,var(--ui-accent-hover,#08439A))] hover:bg-[var(--btn-primary-hover,var(--ui-accent-hover,#08439A))] shadow-[var(--ui-shadow-card)]",
  secondary:
    "bg-[var(--ui-surface,#fff)] text-[var(--btn-secondary-fg,var(--ui-accent,#0B5FD3))] border border-[var(--ui-border-strong,#C9C9C9)] hover:bg-[var(--btn-secondary-hover-bg,var(--ui-accent-soft,#EEF4FF))]",
  outline:
    "bg-[var(--ui-surface,#fff)] text-[var(--btn-secondary-fg,var(--ui-accent,#0B5FD3))] border border-[var(--ui-border-strong,#C9C9C9)] hover:bg-[var(--btn-secondary-hover-bg,var(--ui-accent-soft,#EEF4FF))]",
  ghost:
    "bg-transparent text-[var(--ui-accent,#0B5FD3)] border border-transparent hover:bg-[var(--ui-accent-soft,#EEF4FF)]",
  danger:
    "bg-[var(--ui-negative,#BA0517)] text-[var(--ui-on-accent,#fff)] border border-[var(--ui-negative,#BA0517)] hover:opacity-90 shadow-[var(--ui-shadow-card)]",
};

const Button: React.FC<ButtonProps> = ({
  children,
  size = "md",
  variant = "primary",
  startIcon,
  endIcon,
  onClick,
  className = "",
  disabled = false,
  disabledReason,
  type = "button",
}) => {
  const reasonId = useId();
  const showReason = Boolean(disabled && disabledReason);

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type={type}
        className={[
          "inline-flex items-center justify-center font-normal gap-2 rounded-[var(--radius-md,4px)] transition-[background-color,border-color,color,box-shadow] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-easing,cubic-bezier(0.2,0,0,1))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
          sizeClasses[size],
          variantClasses[variant],
          disabled
            ? "cursor-not-allowed bg-[var(--ui-neutral-soft,#ECEBEA)] text-[var(--ui-text-sub,#444)] border-[var(--ui-border,#E5E5E5)] hover:bg-[var(--ui-neutral-soft,#ECEBEA)] shadow-none opacity-100"
            : "",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={onClick}
        disabled={disabled}
        aria-describedby={showReason ? reasonId : undefined}
      >
        {startIcon && <span className="flex items-center text-current">{startIcon}</span>}
        {children}
        {endIcon && <span className="flex items-center text-current">{endIcon}</span>}
      </button>
      {showReason && (
        <span id={reasonId} className="t-caption text-[var(--ui-text-sub,#444)] max-w-xs">
          {disabledReason}
        </span>
      )}
    </span>
  );
};

export interface ButtonGroupProps {
  children: ReactNode;
  className?: string;
}

/** Joined related secondary actions; put at most one primary at the end (DS). */
export const ButtonGroup: React.FC<ButtonGroupProps> = ({ children, className = "" }) => (
  <div className={`inline-flex flex-wrap items-center gap-[var(--space-2,8px)] ${className}`}>{children}</div>
);

export default Button;
