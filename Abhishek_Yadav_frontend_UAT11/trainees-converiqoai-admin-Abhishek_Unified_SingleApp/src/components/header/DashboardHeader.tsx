'use client';
import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTenant } from '@/context/TenantContext';

type DashboardHeaderProps = {
  title: string;
  subtitle?: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  iconColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  actions?: React.ReactNode;
  showHelp?: boolean;
  onHelpToggle?: () => void;
  helpContent?: React.ReactNode;
  tooltipContent?: React.ReactNode;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  /** Hide breadcrumb trail (enterprise-compact headers). */
  hideBreadcrumbs?: boolean;
  /** Hide subtitle and skip tenant tagline fallback. */
  hideSubtitle?: boolean;
  variant?: 'default' | 'minimal' | 'hero';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  hideTenantPrefix?: boolean;
  tabs?: React.ReactNode;
};

const applyTenantTokens = (value: string | undefined, tenant: ReturnType<typeof useTenant>['tenant']) => {
  if (!value) return '';
  return value
    .replace(/\{\{\s*tenant\.name\s*\}\}/gi, tenant.name)
    .replace(/\{\{\s*tenant\.tagline\s*\}\}/gi, tenant.tagline ?? '')
    .replace(/\{\{\s*tenant\.accent\s*\}\}/gi, tenant.accent ?? '');
};

/** Map legacy white/blue icon classes onto DS accent */
const ICON_OVERRIDE =
  '[&_.text-white]:text-[var(--ui-accent,#0B5FD3)] dark:[&_.text-white]:text-[var(--ui-accent,#0B5FD3)] [&_svg]:text-current';

const ACTION_OVERRIDE = [
  '[&_.backdrop-blur-sm]:backdrop-blur-none',
].join(' ');

export default function DashboardHeader({
  title,
  subtitle,
  icon: Icon,
  iconColor = 'text-[var(--ui-accent,#0B5FD3)]',
  actions,
  showHelp = false,
  onHelpToggle,
  helpContent,
  tooltipContent,
  breadcrumbs,
  hideBreadcrumbs = false,
  hideSubtitle = false,
  variant = 'default',
  size = 'md',
  className = '',
  hideTenantPrefix = true,
  tabs
}: DashboardHeaderProps) {
  const router = useRouter();
  const { tenant } = useTenant();
  const [isHelpVisible, setIsHelpVisible] = useState(showHelp);
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const helpRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const resolvedTitle = React.useMemo(() => {
    const applied = applyTenantTokens(title, tenant).trim();
    if (!applied) {
      return tenant.name;
    }

    if (hideTenantPrefix) {
      return applied;
    }

    const includesTenant = applied.toLowerCase().includes(tenant.name.toLowerCase());
    return includesTenant ? applied : `${tenant.name} ${applied}`.replace(/\s+/g, ' ').trim();
  }, [title, tenant, hideTenantPrefix]);

  const resolvedSubtitle = React.useMemo(() => {
    if (hideSubtitle) return undefined;

    const base = applyTenantTokens(subtitle, tenant).trim();
    const tagline = tenant.tagline?.trim() ?? '';

    if (base && tagline) {
      return base.toLowerCase().includes(tagline.toLowerCase()) ? base : `${base} • ${tagline}`;
    }

    const fallback = base || tagline;
    return fallback ? fallback.trim() : undefined;
  }, [subtitle, tenant, hideSubtitle]);

  const defaultBreadcrumbs = [
    { label: 'Home', href: '/' },
    { label: resolvedTitle }
  ];
  const finalBreadcrumbs = hideBreadcrumbs ? [] : (breadcrumbs || defaultBreadcrumbs);

  const handleHelpToggle = () => {
    setIsHelpVisible(!isHelpVisible);
    onHelpToggle?.();
  };

  const handleTooltipToggle = () => {
    setIsTooltipVisible(!isTooltipVisible);
    if (!isTooltipVisible && isHelpVisible) {
      setIsHelpVisible(false);
      onHelpToggle?.();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      if (isTooltipVisible) {
        setIsTooltipVisible(false);
      }
      if (isHelpVisible) {
        setIsHelpVisible(false);
        onHelpToggle?.();
      }
    }
  };

  useEffect(() => {
    if (isHelpVisible && helpRef.current) {
      helpRef.current.focus();
    }
    if (isTooltipVisible && tooltipRef.current) {
      tooltipRef.current.focus();
    }
  }, [isHelpVisible, isTooltipVisible]);

  const defaultTooltipContent = React.useMemo(() => {
    if (tooltipContent) return tooltipContent;

    const titleLower = resolvedTitle.toLowerCase();

    if (titleLower.includes('lead') && titleLower.includes('management')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Leads Management</strong> helps you track, manage, and convert potential customers into clients.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>View and manage all leads in one centralized location</li>
            <li>Track lead status and conversion progress through the sales pipeline</li>
            <li>Assign leads to team members for better follow-up</li>
            <li>Analyze lead performance, conversion rates, and revenue metrics</li>
            <li>Export lead data for reporting and analysis</li>
            <li>Filter and search leads by name, email, phone, status, or score</li>
            <li>Create new leads manually or import from external sources</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('lead') && titleLower.includes('dashboard')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Leads Dashboard</strong> provides comprehensive analytics and insights into your lead generation and conversion performance.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>View real-time lead statistics and trends</li>
            <li>Analyze conversion rates and pipeline performance</li>
            <li>Track lead sources and identify best-performing channels</li>
            <li>Monitor lead quality scores and qualification metrics</li>
            <li>Review agent performance and assignment efficiency</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('lead') && titleLower.includes('integration')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Lead Integration</strong> allows you to manage and track leads from various integrated sources.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>View leads from integrated platforms and forms</li>
            <li>Filter and search integrated leads efficiently</li>
            <li>Track lead status and assignment information</li>
            <li>Export integrated lead data for analysis</li>
            <li>Monitor lead quality and spam detection</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('dashboard') && !titleLower.includes('lead')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Dashboard</strong> provides an overview of your business metrics and key performance indicators.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Monitor real-time business metrics and KPIs</li>
            <li>Track performance trends over time</li>
            <li>View key statistics at a glance</li>
            <li>Access quick actions and shortcuts</li>
            <li>Filter data by timeline and category</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('chat') && titleLower.includes('dashboard')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Chat Dashboard</strong> provides insights into your chatbot and messaging performance.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Monitor chat volume and response times</li>
            <li>Track user engagement and satisfaction</li>
            <li>Analyze conversation trends and patterns</li>
            <li>View session analytics and user behavior</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('employee') && titleLower.includes('dashboard')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Employee Dashboard</strong> provides an overview of employee performance and activity.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Monitor employee activity and performance metrics</li>
            <li>View employee engagement statistics</li>
            <li>Browse employee directory and profiles</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('helpdesk') || titleLower.includes('ticket')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Helpdesk</strong> helps you manage customer and employee support tickets efficiently.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Create and manage support tickets</li>
            <li>Track ticket status and resolution times</li>
            <li>Assign tickets to support agents</li>
            <li>Monitor support metrics and performance</li>
            <li>View ticket history and analytics</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('guest') || titleLower.includes('organisation') || titleLower.includes('organization')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Guests</strong> is the Knowledge Hub workspace for organizational files, FAQs, and knowledge assets.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Upload and organize guest-facing documents in one place</li>
            <li>Manage FAQ content used by agents and assistants</li>
            <li>Review usage analytics for knowledge retrieval</li>
            <li>Access API tools for knowledge integrations</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('knowledge')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Knowledge Hub</strong> is your central repository for information and resources.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Access documentation and guides</li>
            <li>Search for information quickly</li>
            <li>Manage knowledge base content</li>
            <li>Organize information by categories</li>
          </ul>
        </div>
      );
    } else if (titleLower.includes('recruitment') || titleLower.includes('job') || titleLower.includes('applicant')) {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">Recruitment Center</strong> helps you manage job postings and candidate applications.
          </p>
          <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 text-sm">
            <li>Post and manage job listings</li>
            <li>Review and process candidate applications</li>
            <li>Track application status and progress</li>
            <li>Manage candidate profiles and resumes</li>
            <li>Schedule interviews and assessments</li>
          </ul>
        </div>
      );
    } else {
      return (
        <div className="space-y-3">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong className="text-gray-900 dark:text-white">{resolvedTitle}</strong> - {resolvedSubtitle || 'Manage and track your data efficiently.'}
          </p>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            Use the filters and search options to find what you need. Click on items to view details or take actions. Export data for reporting and analysis.
          </p>
        </div>
      );
    }
  }, [tooltipContent, resolvedTitle, resolvedSubtitle]);

  void variant;

  const getSizeStyles = () => {
    void size;
    return {
      title: 't-page',
      subtitle: 't-caption',
      icon: 'w-9 h-9 sm:w-10 sm:h-10',
      iconSize: 'w-4 h-4 sm:w-5 sm:h-5',
    };
  };

  const sizeStyles = getSizeStyles();

  const infoButtonClass = (active: boolean) =>
    `p-1.5 rounded-[var(--radius-md,4px)] transition-colors duration-[var(--motion-duration-fast,120ms)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)] shrink-0 ${
      active
        ? 'bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)]'
        : 'text-[var(--ui-text-faint,#6B6B6B)] hover:text-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-soft,#EEF4FF)]'
    }`;

  const hasBreadcrumbs = finalBreadcrumbs.length > 0;
  const compactHeader = hideBreadcrumbs || hideSubtitle;

  return (
    <header
      ref={headerRef}
      className={[
        'relative z-10 w-full min-w-0 max-w-full',
        compactHeader ? 'mb-3 sm:mb-4' : 'mb-4 sm:mb-6',
        'rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)]',
        'bg-[var(--ui-surface,#fff)] shadow-[var(--ui-shadow-card)]',
        'px-[var(--space-card-pad,12px)] py-[var(--space-card-pad,12px)]',
        className,
      ].join(' ')}
      onKeyDown={handleKeyDown}
      role="banner"
      aria-label={`Page header for ${resolvedTitle}`}
    >
      <div className="relative z-10 w-full min-w-0 max-w-full">
        {hasBreadcrumbs && (
          <nav
            className="flex items-center text-xs sm:text-[13px] shrink-0 mb-3 min-w-0 overflow-x-auto text-[var(--ui-text-sub,#444)]"
            aria-label="Breadcrumb"
          >
            <ol className="flex items-center">
              {finalBreadcrumbs.map((crumb, index) => (
                <li key={index} className="flex items-center">
                  {index > 0 && (
                    <svg
                      className="w-3.5 h-3.5 mx-1.5 text-[var(--ui-border-strong,#C9C9C9)]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  )}
                  {crumb.href ? (
                    <button
                      onClick={() => router.push(crumb.href!)}
                      className="hover:underline transition-colors font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)] rounded-[var(--radius-md,4px)] px-0.5 text-[var(--ui-link,#0B5CAB)]"
                      aria-label={`Navigate to ${crumb.label}`}
                      title={`Click to navigate to ${crumb.label}`}
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span
                      className="font-medium text-[var(--ui-text,#181818)]"
                      title={`Current page: ${crumb.label}`}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 w-full min-w-0">
          <div className={`flex ${resolvedSubtitle ? 'items-start' : 'items-center'} gap-3 flex-1 min-w-0 w-full sm:w-auto`}>
            <div className={`relative shrink-0 ${ICON_OVERRIDE}`}>
              <div
                className={`${sizeStyles.icon} rounded-[var(--radius-md,4px)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)] border border-[var(--ui-border,#E5E5E5)] flex items-center justify-center`}
                role="img"
                aria-label={`${title} section icon`}
                title={`${resolvedTitle} - Section Icon`}
              >
                <Icon className={`${sizeStyles.iconSize} ${iconColor}`} />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <h1 className={`${sizeStyles.title} text-[var(--ui-text,#181818)] ${resolvedSubtitle ? 'mb-0.5' : 'mb-0'} flex items-center gap-1.5 flex-wrap m-0`}>
                <span className="wrap-break-word" title={`Page Title: ${resolvedTitle}`}>{resolvedTitle}</span>

                <button
                  onClick={handleTooltipToggle}
                  className={infoButtonClass(isTooltipVisible)}
                  title={isTooltipVisible ? 'Hide page information' : 'Show page information'}
                  aria-label={isTooltipVisible ? 'Hide page information' : 'Show page information'}
                  aria-expanded={isTooltipVisible}
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </button>

                {onHelpToggle && (
                  <button
                    onClick={handleHelpToggle}
                    className={infoButtonClass(isHelpVisible)}
                    title={isHelpVisible ? 'Hide Quick Tips' : 'Show Quick Tips'}
                    aria-label={isHelpVisible ? 'Hide Quick Tips' : 'Show Quick Tips'}
                    aria-expanded={isHelpVisible}
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </button>
                )}
              </h1>
              {resolvedSubtitle && (
                <p
                  className={`${sizeStyles.subtitle} text-[var(--ui-text-sub,#444)] mt-1 mb-0 max-w-3xl leading-relaxed line-clamp-2`}
                  title={resolvedSubtitle}
                >
                  {resolvedSubtitle}
                </p>
              )}
            </div>
          </div>

          {actions && (
            <div className={`flex items-stretch sm:items-center gap-2.5 shrink-0 w-full sm:w-auto ${resolvedSubtitle ? 'mt-1 sm:mt-0' : 'mt-0'} ${ACTION_OVERRIDE}`}>
              {actions}
            </div>
          )}
        </div>

        {tabs && (
          <div className={`${compactHeader ? 'mt-3 sm:mt-3.5' : 'mt-3.5 sm:mt-4'} w-full`}>
            {tabs}
          </div>
        )}

        {isTooltipVisible && (
          <div
            ref={tooltipRef}
            className="mt-4 p-4 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-gray-800/80 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-gray-700 focus:outline-none"
            tabIndex={-1}
            role="region"
            aria-label="Page Information"
            aria-live="polite"
          >
            <div className="flex items-start justify-between mb-3">
              <h3 className="t-h3 text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2 m-0">
                <svg className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Page Information
              </h3>
              <button
                onClick={handleTooltipToggle}
                className="p-1 rounded-[var(--radius-md,4px)] text-[var(--ui-text-faint,#6B6B6B)] hover:text-[var(--ui-text,#181818)] hover:bg-[var(--ui-accent-soft,#EEF4FF)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]"
                aria-label="Close Page Information"
                title="Close"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="text-[var(--ui-text-sub,#444)] text-sm">
              {defaultTooltipContent}
            </div>
          </div>
        )}

        {isHelpVisible && helpContent && (
          <div
            ref={helpRef}
            className="mt-4 p-4 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-gray-800/80 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-gray-700 focus:outline-none"
            tabIndex={-1}
            role="region"
            aria-label="Quick Tips"
            aria-live="polite"
          >
            <div className="flex items-start justify-between mb-3">
              <h3 className="t-h3 text-[var(--ui-text,#181818)] dark:text-white m-0">Quick Tips</h3>
              <button
                onClick={handleHelpToggle}
                className="p-1 rounded-[var(--radius-md,4px)] text-[var(--ui-text-faint,#6B6B6B)] hover:text-[var(--ui-text,#181818)] hover:bg-[var(--ui-accent-soft,#EEF4FF)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]"
                aria-label="Close Quick Tips"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="text-[var(--ui-text-sub,#444)] text-sm">
              {helpContent}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
