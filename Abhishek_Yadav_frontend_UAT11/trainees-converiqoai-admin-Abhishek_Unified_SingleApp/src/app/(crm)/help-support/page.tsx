"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export default function HelpSupportPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
        {/* Back Link */}
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#137BFF] hover:underline"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>
        </div>

        {/* Support Table Card */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#EEF3FA] text-gray-700 font-semibold text-[13px] border-b border-gray-200">
                <th className="py-4 px-6 w-36">Level</th>
                <th className="py-4 px-6">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-[13px]">
              <tr className="hover:bg-gray-50/50 transition-colors">
                <td className="py-4 px-6 font-semibold text-gray-800">
                  Level 1
                </td>
                <td className="py-4 px-6 text-gray-600 leading-relaxed">
                  For any support queries, kindly reach out to{" "}
                  <a
                    href="mailto:maglo-support@makunaiglobal.ai"
                    className="text-[#137BFF] hover:underline"
                  >
                    maglo-support@makunaiglobal.ai
                  </a>
                </td>
              </tr>
              <tr className="hover:bg-gray-50/50 transition-colors">
                <td className="py-4 px-6 font-semibold text-gray-800">
                  Level 2
                </td>
                <td className="py-4 px-6 text-gray-600 leading-relaxed">
                  For any account and billing related queries, kindly reach out to your Customer Success Manager{" "}
                  <a
                    href="mailto:abhishek.gupta@makunaiglobal.ai"
                    className="text-[#137BFF] hover:underline"
                  >
                    abhishek.gupta@makunaiglobal.ai
                  </a>
                </td>
              </tr>
              <tr className="hover:bg-gray-50/50 transition-colors">
                <td className="py-4 px-6 font-semibold text-gray-800">
                  Level 3
                </td>
                <td className="py-4 px-6 text-gray-600 leading-relaxed">
                  If you don't get a response within 24 hours and wish to escalate, please reach out with the Ticket ID provided, to{" "}
                  <a
                    href="tel:+918595676405"
                    className="text-[#137BFF] hover:underline font-medium"
                  >
                    +918595676405
                  </a>{" "}
                  or write us at{" "}
                  <a
                    href="mailto:sales@makunaiglobal.ai"
                    className="text-[#137BFF] hover:underline"
                  >
                    sales@makunaiglobal.ai
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Footer Watermark */}
        <div className="mt-12 text-center text-xs text-gray-400">
          © 2026 <span className="text-[#137BFF] font-medium">Converiqo. Powered by ORBIT Enterprise Technologies.</span> All Rights Reserved
        </div>
      </div>
    </div>
  );
}
