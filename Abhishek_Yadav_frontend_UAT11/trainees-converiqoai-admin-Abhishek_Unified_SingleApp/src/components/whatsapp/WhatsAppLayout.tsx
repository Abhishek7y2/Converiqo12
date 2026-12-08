"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { whatsappService, type WhatsAppDashboardMetrics } from "@/services/whatsapp/whatsappService";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Target,
  Megaphone,
  FileText,
  CreditCard,
  Settings,
  GitBranch,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Phone,
  UserCheck,
  Sliders,
  Sparkles,
  CheckCircle,
  Plus,
  Search,
  UploadCloud,
  Bot,
  User,
  X,
  Headphones,
} from "lucide-react";
import { MetaOnboardingModal } from "@/features/management/MetaOnboardingModal";
import ThemeToggle from "@/components/common/ThemeToggle";

export const WhatsAppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [managementOpen, setManagementOpen] = useState(true);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  
  // Balance recharge modals state
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState("1000");
  const [dashMetrics, setDashMetrics] = useState<WhatsAppDashboardMetrics | null>(null);
  const [userName, setUserName] = useState("Workspace Admin");

  useEffect(() => {
    let mounted = true;
    try {
      const rawUser = localStorage.getItem("user") || localStorage.getItem("auth_user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        const full = [parsed?.firstName, parsed?.lastName].filter(Boolean).join(" ").trim();
        if (full || parsed?.name || parsed?.email) {
          setUserName(full || parsed?.name || parsed?.email);
        }
      }
    } catch {
      // Ignore invalid localStorage
    }
    whatsappService
      .getDashboard()
      .then((res) => {
        if (mounted && res?.metrics) setDashMetrics(res.metrics);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const dayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const greetingName = dashMetrics?.businessName || userName;
  const walletBalance = Number(dashMetrics?.walletBalanceInr || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const connectedPhone = dashMetrics?.phoneNumbers?.[0]?.displayPhoneNumber || "Not connected";
  const hasConnectedPhone = Boolean(dashMetrics?.phoneNumbers?.length);

  const isWhatsAppPrefixed = pathname?.startsWith("/whatsapp");
  const getHref = (path: string) => (isWhatsAppPrefixed ? `/whatsapp${path}` : path);

  const checkActive = (itemPath: string) => {
    if (itemPath === "/dashboard") {
      return (
        pathname === "/" ||
        pathname === "/dashboard" ||
        pathname === "/whatsapp" ||
        pathname === "/whatsapp/dashboard"
      );
    }
    return pathname === itemPath || pathname === `/whatsapp${itemPath}` || 
      pathname.startsWith(`${itemPath}/`) || pathname.startsWith(`/whatsapp${itemPath}/`);
  };

  const navItems = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Inbox", path: "/inbox", icon: MessageSquare },
    { label: "Contacts", path: "/contacts", icon: User },
    { label: "Audience", path: "/audience", icon: Users },
    { label: "Campaign", path: "/campaign", icon: Megaphone },
    { label: "Templates", path: "/templates", icon: FileText },
    { label: "Bills & Payments", path: "/bills-and-payments", icon: CreditCard },
    { label: "Automation", path: "/automation", icon: Settings },
    { label: "Flows", path: "/flows", icon: GitBranch },
  ];

  const managementItems = [
    { label: "Phone", path: "/business-profile", icon: Phone },
    { label: "Users", path: "/user-management", icon: UserCheck },
    { label: "Configuration", path: "/configuration", icon: Sliders },
  ];

  const handleProceedToSummary = () => {
    setShowAddMoney(false);
    setShowSummaryModal(true);
  };

  const handleConfirmRecharge = async () => {
    try {
      const apiClient = (await import("@/services/api/api-client")).default;
      await apiClient.post("/api/v1/billing/topup", {
        amount: numAmount,
        channel: "whatsapp",
        description: "WhatsApp Wallet Top-Up",
      });
      const res = await whatsappService.getDashboard();
      if (res?.metrics) setDashMetrics(res.metrics);
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || "Wallet top-up requires admin billing permission.");
    } finally {
      setShowSummaryModal(false);
    }
  };

  const numAmount = parseFloat(rechargeAmount) || 0;
  const gstAmount = numAmount * 0.18;
  const totalPayable = numAmount + gstAmount;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F3F3F3] dark:bg-[#08111F] text-[#181818] dark:text-[#E7ECF1] font-sans antialiased">
      {/* Enterprise WhatsApp Left Dock Rail (Strictly 4px Radius) */}
      <aside className="w-[188px] min-w-[188px] max-w-[188px] shrink-0 h-full bg-white dark:bg-[#0E1C33] border-r border-[#E5E5E5] dark:border-[#22365A] text-[#444444] dark:text-[#ACB9C8] flex flex-col justify-between z-20 shadow-xs select-none">
        <div className="flex flex-col h-full overflow-hidden">
          {/* Logo Header (50px ORBIT Topbar Height) */}
          <div className="h-[50px] px-4 flex items-center justify-between border-b border-[#E5E5E5] dark:border-[#22365A]">
            <Link href={getHref("/dashboard")} className="flex items-center gap-2 hover:opacity-90 transition-opacity">
              <div className="flex items-center gap-2">
                {/* Official WhatsApp Green Brand Mark */}
                <div className="relative w-7 h-7 flex items-center justify-center rounded-[4px] bg-[#008069] text-white shadow-2xs">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <path d="M12.031 2C6.51 2 2.016 6.494 2.016 12.016c0 1.834.498 3.553 1.365 5.04L2.008 22l5.093-1.336a9.957 9.957 0 0 0 4.93 1.352h.004c5.522 0 10.016-4.494 10.016-10.016 0-5.522-4.494-10-10.02-10zm5.836 14.199c-.244.688-1.42 1.312-1.957 1.364-.537.051-1.042.235-3.48-.73-2.92-1.157-4.81-4.14-4.956-4.333-.146-.194-1.184-1.574-1.184-3 0-1.426.745-2.128 1.01-2.42.266-.293.582-.365.776-.365.195 0 .39.002.56.01.18.01.422-.069.66.505.244.583.827 2.017.9 2.164.073.146.122.316.024.51-.097.195-.146.317-.292.487-.146.17-.308.38-.44.51-.146.146-.298.304-.128.597.17.292.756 1.246 1.623 2.017 1.116.993 2.057 1.3 2.349 1.446.292.146.463.122.633-.073.17-.195.73-852.924-1.144.195-.292.39-.243.657-.146.267.098 1.69.797 1.982.943.292.146.486.219.56.34.073.122.073.707-.171 1.395z" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold tracking-tight text-[#071A3B] dark:text-white leading-tight">
                    WhatsApp
                  </span>
                  <span className="text-[10px] text-[#008069] font-semibold tracking-wider uppercase -mt-0.5">
                    Enterprise
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* Vertical Navigation Rail */}
          <nav className="p-2 space-y-0.5 overflow-y-auto flex-1 scrollbar-thin">
            {navItems.map((item) => {
              const isActive = checkActive(item.path);

              return (
                <Link
                  key={item.path}
                  href={getHref(item.path)}
                  className={`w-full py-2 px-2 rounded-[4px] flex flex-col items-center justify-center gap-1 transition-all ${
                    isActive
                      ? "bg-[#008069] text-white shadow-2xs font-semibold"
                      : "text-[#444444] dark:text-[#ACB9C8] hover:text-[#008069] hover:bg-[#E7F7EF] dark:hover:bg-[#13243F]"
                  }`}
                >
                  <item.icon className={`w-4 h-4 ${isActive ? "text-white" : "text-[#008069] dark:text-[#ACB9C8]"}`} />
                  <span className="text-[11px] leading-tight text-center tracking-tight font-medium">
                    {item.label}
                  </span>
                </Link>
              );
            })}

            {/* Management Collapsible Group */}
            <div className="pt-2 border-t border-[#E5E5E5] dark:border-[#22365A] mt-2">
              <button
                onClick={() => setManagementOpen(!managementOpen)}
                className="w-full py-1.5 px-2 rounded-[4px] flex flex-col items-center justify-center gap-0.5 text-[#444444] dark:text-[#ACB9C8] hover:text-[#008069] hover:bg-[#E7F7EF] dark:hover:bg-[#13243F] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4 text-[#008069] dark:text-[#ACB9C8]" />
                  {managementOpen ? (
                    <ChevronUp className="w-3 h-3 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-3 h-3 text-gray-400" />
                  )}
                </div>
                <span className="text-[11px] font-medium tracking-tight">Management</span>
              </button>

              {managementOpen && (
                <div className="mt-1 space-y-0.5 pt-1">
                  {managementItems.map((sub) => {
                    const isSubActive = checkActive(sub.path);
                    return (
                      <Link
                        key={sub.path}
                        href={getHref(sub.path)}
                        className={`w-full py-1.5 px-2 rounded-[4px] flex flex-col items-center justify-center gap-1 transition-all ${
                          isSubActive
                            ? "bg-[#008069] text-white shadow-2xs font-semibold"
                            : "text-[#444444] dark:text-[#ACB9C8] hover:text-[#008069] hover:bg-[#E7F7EF] dark:hover:bg-[#13243F]"
                        }`}
                      >
                        <sub.icon className={`w-3.5 h-3.5 ${isSubActive ? "text-white" : "text-[#008069] dark:text-[#ACB9C8]"}`} />
                        <span className="text-[11px] font-medium">{sub.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* User Profile Card (Strictly 4px Radius) */}
          <div className="p-2 border-t border-[#E5E5E5] dark:border-[#22365A]">
            <div className="bg-[#008069] text-white py-1.5 px-2.5 rounded-[4px] flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-[2px] bg-white/20 text-white flex items-center justify-center text-xs font-bold">
                  {userName.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-semibold tracking-tight truncate max-w-[110px]">{userName}</span>
              </div>
              <div className="w-2 h-2 rounded-full bg-[#25D366] ring-2 ring-white/30 animate-pulse" />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* ORBIT Standard Top Header (50px Height) */}
        <header className="h-[50px] bg-white dark:bg-[#0E1C33] border-b border-[#E5E5E5] dark:border-[#22365A] px-6 flex items-center justify-between shrink-0 z-10 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6B6B] dark:text-[#A0AEBD]">
              WHATSAPP ENTERPRISE
            </div>
            <div className="h-3.5 w-px bg-gray-200 dark:bg-gray-700" />
            <h1 className="text-sm font-bold text-[#181818] dark:text-white tracking-tight">
              Happy {dayName}, {greetingName}
            </h1>

            {/* Product Switcher Pills: CRM | Voice AI | WhatsApp */}
            <nav className="hidden sm:flex items-center gap-1 bg-gray-100 dark:bg-[#13243F] p-0.5 rounded-lg border border-gray-200 dark:border-[#22365A] ml-1">
              <Link
                href="/crm-leads"
                className="px-2.5 py-1 rounded-[6px] text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50 flex items-center gap-1"
              >
                <span>CRM</span>
              </Link>
              <Link
                href="/voice/dashboard"
                className="px-2.5 py-1 rounded-[6px] text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50 flex items-center gap-1"
              >
                <span>Voice AI</span>
              </Link>
              <Link
                href="/whatsapp/dashboard"
                className="px-2.5 py-1 rounded-[6px] text-xs font-bold bg-white dark:bg-[#1E3A66] text-[#008069] shadow-xs flex items-center gap-1"
              >
                <span>WhatsApp</span>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Meta Onboarding button with 4px radius & WhatsApp Emerald Accent */}
            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] border border-[#008069] text-[#008069] bg-[#E7F7EF]/50 hover:bg-[#E7F7EF] text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Onboarding Guide</span>
            </button>

            {/* Wallet Balance Pill with 4px radius (32px Control Height) */}
            <button
              onClick={() => setShowAddMoney(true)}
              className="h-8 px-3.5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Add wallet balance for WhatsApp campaigns"
            >
              <span>Balance: ₹ {walletBalance}</span>
            </button>

            {/* Connected Number Pill with Official WhatsApp Green Beacon (#25D366) */}
            <div className="flex items-center gap-2 h-8 px-3 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-xs font-medium shadow-2xs cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition-colors">
              <span className={`w-2 h-2 rounded-full ${hasConnectedPhone ? "bg-[#25D366] animate-pulse" : "bg-gray-400"}`} />
              <span className="text-gray-800 dark:text-gray-200 text-xs font-mono font-medium">{connectedPhone}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </div>

            {/* Dark / Light Mode Switcher */}
            <ThemeToggle showLabel />
          </div>
        </header>

        {/* Scrollable Page Body (12px Compact Padding = space-3) */}
        <main className="flex-1 overflow-y-auto p-4 md:p-5 bg-[#F3F3F3] dark:bg-[#08111F]">
          <ErrorBoundary sectionName="WhatsApp Workspace">{children}</ErrorBoundary>
        </main>
      </div>

      {/* Meta Onboarding Modal */}
      <MetaOnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onSuccess={() => setIsOnboardingOpen(false)}
      />

      {/* Add Wallet Balance Modal with 4px Radius & WhatsApp Emerald */}
      {showAddMoney && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.42)] dark:bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] p-6 max-w-md w-full shadow-lg border border-[#E5E5E5] dark:border-[#22365A] animate-in fade-in zoom-in-95 duration-120">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <h3 className="text-base font-bold text-[#181818] dark:text-white">
                Add Wallet Balance
              </h3>
              <button
                onClick={() => setShowAddMoney(false)}
                className="text-gray-400 hover:text-gray-700 dark:hover:text-white p-1 rounded-[2px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6B6B6B] dark:text-[#A0AEBD] my-3">
              Enter the amount to recharge your WhatsApp business messaging wallet:
            </p>

            <div className="relative mb-3">
              <span className="absolute left-3 top-2 text-xs font-bold text-gray-500">₹</span>
              <input
                type="number"
                value={rechargeAmount}
                onChange={(e) => setRechargeAmount(e.target.value)}
                placeholder="1000"
                className="w-full h-8 pl-7 pr-3 text-xs font-semibold border border-[#747474] dark:border-[#6F86A6] rounded-[4px] bg-white dark:bg-[#13243F] text-[#181818] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#008069]"
              />
            </div>

            {/* Quick Pills (4px Radius) */}
            <div className="flex items-center gap-2 mb-4">
              {["1000", "5000", "10000", "20000"].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setRechargeAmount(amt)}
                  className={`h-7 px-2.5 rounded-[4px] text-xs font-semibold transition-all ${
                    rechargeAmount === amt
                      ? "bg-[#E7F7EF] text-[#008069] border border-[#008069]"
                      : "border border-[#E5E5E5] dark:border-[#22365A] text-[#444444] dark:text-[#ACB9C8] hover:bg-[#F3F3F3]"
                  }`}
                >
                  ₹{Number(amt).toLocaleString("en-IN")}
                </button>
              ))}
            </div>

            {/* Terms and Conditions */}
            <div className="text-[11px] text-[#6B6B6B] dark:text-[#A0AEBD] space-y-1 mb-5 p-2.5 bg-[#F3F3F3] dark:bg-[#13243F] rounded-[4px]">
              <span className="font-semibold text-[#181818] dark:text-[#E7ECF1] block mb-0.5">
                Billing Rules
              </span>
              <p>• Meta conversation charges are debited automatically per message delivery.</p>
              <p>• Wallet balance is non-refundable and strictly workspace-isolated.</p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E5E5] dark:border-[#22365A]">
              <button
                onClick={() => setShowAddMoney(false)}
                className="h-8 px-4 rounded-[4px] border border-[#C9C9C9] dark:border-[#34507A] text-[#444444] dark:text-[#ACB9C8] hover:bg-[#F3F3F3] font-semibold text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleProceedToSummary}
                className="h-8 px-4 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white font-semibold text-xs transition-colors shadow-2xs"
              >
                Proceed to Pay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recharge Summary Modal with 4px Radius */}
      {showSummaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.42)] dark:bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] p-6 max-w-md w-full shadow-lg border border-[#E5E5E5] dark:border-[#22365A] animate-in fade-in zoom-in-95 duration-120">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <h3 className="text-base font-bold text-[#181818] dark:text-white">
                Recharge Summary
              </h3>
              <button
                onClick={() => setShowSummaryModal(false)}
                className="text-gray-400 hover:text-gray-700 dark:hover:text-white p-1 rounded-[2px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-[#E5E5E5] dark:divide-[#22365A] text-xs my-4">
              <div className="py-2 flex justify-between text-[#444444] dark:text-[#ACB9C8]">
                <span>Recharge Amount</span>
                <span className="font-semibold text-[#181818] dark:text-white font-mono">₹{numAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="py-2 flex justify-between text-[#444444] dark:text-[#ACB9C8]">
                <span>GST (18% CGST + SGST)</span>
                <span className="font-semibold text-[#181818] dark:text-white font-mono">+ ₹{gstAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="py-2.5 flex justify-between text-sm font-bold text-[#008069] dark:text-[#00A884]">
                <span>Total Payable</span>
                <span className="font-mono">₹{totalPayable.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 mt-4 pt-2 border-t border-[#E5E5E5] dark:border-[#22365A]">
              <button
                onClick={() => {
                  setShowSummaryModal(false);
                  setShowAddMoney(true);
                }}
                className="h-8 px-4 rounded-[4px] border border-[#C9C9C9] dark:border-[#34507A] text-[#444444] dark:text-[#ACB9C8] font-semibold text-xs hover:bg-[#F3F3F3] transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleConfirmRecharge}
                className="h-8 px-5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white font-semibold text-xs transition-colors shadow-2xs"
              >
                Confirm & Pay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
