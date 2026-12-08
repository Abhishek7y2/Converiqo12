"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  Download,
  RefreshCw,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Filter,
  X,
  CreditCard,
  Check,
} from "lucide-react";
import apiClient from "@/services/api/api-client";

interface BillingTransactionRow {
  id: string;
  date: string;
  time: string;
  botName: string;
  transactionDetails: string;
  phoneNumber: string;
  amount: number;
  isCredit: boolean;
  status: string;
  balanceAfter: number;
}

export const WhatsAppBillsPaymentsView: React.FC = () => {
  const [transactions, setTransactions] = useState<BillingTransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "credits" | "debits">("all");
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [showRechargeSummary, setShowRechargeSummary] = useState(false);
  const [amountInput, setAmountInput] = useState("5000");
  const [page, setPage] = useState(1);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get("/api/v1/billing/transactions");
      const raw = Array.isArray(data.items) ? data.items : Array.isArray(data.transactions) ? data.transactions : [];
      const mapped: BillingTransactionRow[] = raw.map((tx: any) => {
        const dt = tx.createdAt ? new Date(tx.createdAt) : new Date();
        return {
          id: tx.id,
          date: dt.toLocaleDateString("en-GB"),
          time: dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          botName: tx.referenceType || "Wallet",
          transactionDetails: tx.description || tx.type || "Transaction",
          phoneNumber: "—",
          amount: Number(tx.amount || 0),
          isCredit: tx.type === "CREDIT" || tx.type === "TOPUP",
          status: tx.status || "COMPLETED",
          balanceAfter: Number(tx.balanceAfter || 0),
        };
      });
      setTransactions(mapped);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load billing transactions.");
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);
  const [columnsVisibility, setColumnsVisibility] = useState<Record<string, boolean>>({
    dateTime: true,
    botName: true,
    transactionDetails: true,
    phoneNumber: true,
    amount: true,
    status: true,
    balance: true,
  });

  const toggleColumn = (key: string) => {
    setColumnsVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filtered = transactions.filter((t) => {
    if (activeTab === "credits") return t.isCredit;
    if (activeTab === "debits") return !t.isCredit;
    return true;
  });

  const numAmount = Number(amountInput) || 5000;
  const gstAmount = numAmount * 0.18;
  const totalPayable = numAmount + gstAmount;

  return (
    <div className="space-y-6">
      {/* Filters and Action Bar (Standard 32px height, 4px radius) */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as any)}
            className="h-8 px-2.5 text-xs font-semibold border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#071A3B] text-gray-700 dark:text-gray-200 shadow-2xs focus:outline-none focus:border-[#008069]"
          >
            <option value="all">All Transaction Types</option>
            <option value="credits">Credits / Top-ups</option>
            <option value="debits">Debits / Usage</option>
          </select>
        </div>

        {/* Buttons (32px Controls, 4px Radius) */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowAddMoney(true)}
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Money</span>
          </button>

          <button
            onClick={() => {
              const csvRows = [
                ["Date", "Time", "Bot/Source", "Details", "Amount", "Type", "Status", "Balance After"].join(","),
                ...filtered.map((t) =>
                  [
                    t.date,
                    t.time,
                    `"${t.botName}"`,
                    `"${t.transactionDetails}"`,
                    t.amount.toFixed(2),
                    t.isCredit ? "CREDIT" : "DEBIT",
                    t.status,
                    t.balanceAfter.toFixed(2),
                  ].join(",")
                ),
              ];
              const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `whatsapp-billing-${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="h-8 px-3 bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-gray-400" />
            <span>Export Statement</span>
          </button>

          <button
            onClick={loadTransactions}
            title="Refresh transactions"
            className="h-8 w-8 flex items-center justify-center bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-[4px] text-xs font-semibold shadow-2xs hover:bg-gray-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tabs Row (ORBIT Tab Strip with #008069 accent) */}
      <div className="flex items-center gap-6 border-b border-gray-200 dark:border-gray-800 text-xs font-semibold">
        {[
          { id: "all", label: "All Transactions" },
          { id: "credits", label: "Credits" },
          { id: "debits", label: "Debits" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`pb-2.5 transition-colors relative ${
              activeTab === tab.id
                ? "text-[#008069] font-bold border-b-2 border-[#008069]"
                : "text-gray-500 hover:text-gray-800 dark:hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Transactions Table Card (32px row heights, 4px radius) */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                {columnsVisibility.dateTime && <th className="px-3.5">DATE &amp; TIME</th>}
                {columnsVisibility.botName && <th className="px-3.5">BOT NAME</th>}
                {columnsVisibility.transactionDetails && <th className="px-3.5">TRANSACTION DETAILS</th>}
                {columnsVisibility.phoneNumber && <th className="px-3.5">PHONE NUMBER</th>}
                {columnsVisibility.amount && <th className="px-3.5">AMOUNT</th>}
                {columnsVisibility.status && <th className="px-3.5">STATUS</th>}
                {columnsVisibility.balance && <th className="px-3.5 text-right">BALANCE</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-3.5 py-8 text-center text-gray-400">
                    Loading transactions...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7} className="px-3.5 py-6 text-center text-red-600">
                    {error}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3.5 py-8 text-center text-gray-400">
                    No billing transactions found.
                  </td>
                </tr>
              ) : (
              filtered.slice((page - 1) * 20, page * 20).map((tx) => (
                <tr
                  key={tx.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  {columnsVisibility.dateTime && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-600 dark:text-gray-300">
                      <span className="font-semibold mr-1.5">{tx.date}</span>
                      <span className="text-gray-400">{tx.time}</span>
                    </td>
                  )}

                  {columnsVisibility.botName && (
                    <td className="px-3.5 font-medium text-gray-800 dark:text-gray-200">
                      {tx.botName}
                    </td>
                  )}

                  {columnsVisibility.transactionDetails && (
                    <td className="px-3.5">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            tx.isCredit
                              ? "bg-emerald-100 text-[#008069] dark:bg-emerald-950/60 dark:text-emerald-400"
                              : "bg-red-50 text-red-500 dark:bg-red-950/40"
                          }`}
                        >
                          {tx.isCredit ? (
                            <ArrowDownLeft className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                        </div>
                        <span className="text-gray-700 dark:text-gray-200">
                          {tx.transactionDetails}
                        </span>
                      </div>
                    </td>
                  )}

                  {columnsVisibility.phoneNumber && (
                    <td className="px-3.5 font-mono text-gray-600 dark:text-gray-300">
                      {tx.phoneNumber}
                    </td>
                  )}

                  {columnsVisibility.amount && (
                    <td className="px-3.5 font-semibold font-mono">
                      <span
                        className={
                          tx.isCredit
                            ? "text-[#008069] dark:text-emerald-400"
                            : "text-red-500"
                        }
                      >
                        {tx.isCredit ? `+ ₹${tx.amount.toFixed(2)}` : `- ₹${tx.amount.toFixed(2)}`}
                      </span>
                    </td>
                  )}

                  {columnsVisibility.status && (
                    <td className="px-3.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#E7F7EF] text-[#008069] dark:bg-[#008069]/20 dark:text-emerald-300 font-semibold text-[10px] border border-[#A7F3D0]">
                        {tx.status}
                      </span>
                    </td>
                  )}

                  {columnsVisibility.balance && (
                    <td className="px-3.5 text-right font-mono font-semibold text-gray-900 dark:text-white">
                      ₹{tx.balanceAfter.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  )}
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination matching standard */}
        {(() => {
          const totalPages = Math.max(1, Math.ceil(filtered.length / 20));
          const safePage = Math.min(page, totalPages);
          const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * 20 + 1;
          const endIdx = Math.min(safePage * 20, filtered.length);
          return (
            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3">
              <div className="flex items-center gap-4">
                <span>Showing {startIdx} to {endIdx} of {filtered.length} results</span>
              </div>

              <div className="flex items-center gap-2">
                <span>Page {safePage} of {totalPages}</span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={safePage <= 1}
                    onClick={() => setPage(Math.max(1, safePage - 1))}
                    className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                    className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Modal 1: Add Wallet Balance (4px Radius & ORBIT Enterprise Tokens) */}
      {showAddMoney && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
              <h3 className="text-xs font-semibold tracking-tight text-[#071A3B] dark:text-white">
                Add Wallet Balance
              </h3>
              <button
                onClick={() => setShowAddMoney(false)}
                className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500 mt-3 mb-4">
              Add funds to maintain live WhatsApp conversational tiers without interruption.
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Enter Amount (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-semibold text-gray-400">₹</span>
                  <input
                    type="number"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full h-8 pl-7 pr-3 border border-gray-300 dark:border-gray-700 rounded-[4px] text-xs bg-white dark:bg-gray-800 text-gray-800 dark:text-white font-mono font-semibold focus:outline-none focus:border-[#008069]"
                    placeholder="Enter amount"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1.5">
                  Popular Amounts
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {["500", "1000", "2000", "5000"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountInput(amt)}
                      className={`h-8 text-xs font-semibold rounded-[4px] border transition-all ${
                        amountInput === amt
                          ? "border-[#008069] bg-[#E7F7EF] dark:bg-[#008069]/20 text-[#008069]"
                          : "border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      ₹{Number(amt).toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-[4px] space-y-1.5 text-xs border border-gray-200 dark:border-gray-700">
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>Recharge Amount</span>
                  <span className="font-mono font-semibold">₹{numAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>GST (18%)</span>
                  <span className="font-mono font-semibold">₹{gstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between font-semibold text-gray-900 dark:text-white pt-1 border-t border-gray-200 dark:border-gray-700">
                  <span>Total Amount</span>
                  <span className="font-mono text-[#008069]">₹{totalPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAddMoney(false)}
                className="flex-1 h-8 text-xs font-semibold rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddMoney(false);
                  setShowRechargeSummary(true);
                }}
                className="flex-1 h-8 text-xs font-semibold rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white shadow-2xs transition-colors"
              >
                Proceed to Recharge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Recharge Summary */}
      {showRechargeSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
              <h3 className="text-xs font-semibold tracking-tight text-[#071A3B] dark:text-white">
                Recharge Summary
              </h3>
              <button
                onClick={() => setShowRechargeSummary(false)}
                className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 bg-[#E7F7EF] dark:bg-[#008069]/20 rounded-[4px] my-4 flex items-center gap-3 border border-[#A7F3D0] dark:border-[#008069]/40">
              <CreditCard className="w-5 h-5 text-[#008069]" />
              <div>
                <span className="text-xs font-semibold text-gray-800 dark:text-white">Instant Credit</span>
                <p className="text-[11px] text-gray-600 dark:text-gray-300">Balance is instantly updated upon successful gateway callback.</p>
              </div>
            </div>

            <div className="space-y-2 mb-6 text-xs">
              <div className="flex justify-between py-2 border-b border-gray-100 dark:border-gray-800 text-gray-600 dark:text-gray-400">
                <span>Base Recharge Amount</span>
                <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                  ₹{numAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100 dark:border-gray-800 text-gray-600 dark:text-gray-400">
                <span>Integrated GST (IGST 18%)</span>
                <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                  ₹{gstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between py-2 text-xs font-semibold text-gray-900 dark:text-white">
                <span>Total Payable Amount</span>
                <span className="font-mono text-[#008069]">
                  ₹{totalPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowRechargeSummary(false);
                  setShowAddMoney(true);
                }}
                className="flex-1 h-8 text-xs font-semibold rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 transition-colors"
              >
                Back
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiClient.post("/api/v1/billing/topup", {
                      amount: numAmount,
                      channel: "whatsapp",
                      description: "WhatsApp Wallet Top-Up",
                    });
                    await loadTransactions();
                    setShowRechargeSummary(false);
                  } catch (err: any) {
                    setError(
                      err?.response?.data?.message ||
                        err?.message ||
                        "Wallet top-up requires admin billing permission."
                    );
                    setShowRechargeSummary(false);
                  }
                }}
                className="flex-1 h-8 text-xs font-semibold rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white shadow-2xs transition-colors cursor-pointer"
              >
                Make Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
