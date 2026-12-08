import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="w-12 h-12 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center font-bold text-xl">
        404
      </div>
      <h2 className="text-lg font-bold text-[var(--ui-text,#181818)] dark:text-white">
        CRM Page Not Found
      </h2>
      <p className="text-xs text-[var(--ui-text-sub,#444444)] dark:text-gray-400 max-w-sm">
        The requested CRM screen or record view does not exist or has been moved.
      </p>
      <Link
        href="/leads-dashboard"
        className="h-8 px-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Return to CRM Dashboard</span>
      </Link>
    </div>
  );
}

