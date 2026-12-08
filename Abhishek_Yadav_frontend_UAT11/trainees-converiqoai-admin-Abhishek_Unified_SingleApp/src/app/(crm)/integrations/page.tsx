"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, ArrowRightLeft } from "lucide-react";

interface IntegrationItem {
  id: string;
  name: string;
  type: string;
  logo: string;
  status: "Active" | "Inactive";
  dateTopRight?: string;
  addedBy?: string;
  lastUpdated: string;
  hasDisconnect?: boolean;
  mappings?: {
    active: number;
    total: number;
    inactive: number;
  };
  detailsLink?: string;
}

const INTEGRATIONS: IntegrationItem[] = [
  {
    id: "fb",
    name: "Aman Rawat",
    type: "Facebook",
    logo: "f",
    status: "Active",
    dateTopRight: "16/10/2026",
    addedBy: "Charles Hamilton",
    lastUpdated: "16/10/2026",
    hasDisconnect: true,
  },
  {
    id: "gads",
    name: "Google Ads",
    type: "Google Ads",
    logo: "G",
    status: "Active",
    dateTopRight: "27/02/2026",
    lastUpdated: "24/09/2026",
    detailsLink: "/google-configuration-overview",
    mappings: {
      active: 4,
      total: 4,
      inactive: 0,
    },
  },
  {
    id: "99acres",
    name: "99 Acres",
    type: "99 Acres",
    logo: "99",
    status: "Active",
    lastUpdated: "18/09/2026",
    mappings: {
      active: 3,
      total: 3,
      inactive: 0,
    },
  },
  {
    id: "housing",
    name: "Housing.com",
    type: "Housing.com",
    logo: "H",
    status: "Active",
    lastUpdated: "12/08/2026",
    mappings: {
      active: 2,
      total: 2,
      inactive: 0,
    },
  },
  {
    id: "justdial",
    name: "Just Dial",
    type: "Just Dial",
    logo: "Jd",
    status: "Active",
    lastUpdated: "14/04/2026",
    mappings: {
      active: 1,
      total: 1,
      inactive: 0,
    },
  },
  {
    id: "leadbridge",
    name: "Maglo LeadBridge",
    type: "Maglo LeadBridge",
    logo: "M",
    status: "Active",
    lastUpdated: "01/09/2026",
    mappings: {
      active: 1,
      total: 1,
      inactive: 0,
    },
  },
];

export default function IntegrationsPage() {
  const [items, setItems] = useState<IntegrationItem[]>(INTEGRATIONS);

  const handleDisconnect = (id: string) => {
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, status: "Inactive", hasDisconnect: false } : item
      )
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-2 mb-6 text-gray-800 font-semibold text-lg">
          <ArrowRightLeft className="w-5 h-5 text-[#137BFF]" />
          <span>Active Integrations</span>
        </div>

        {/* Integration Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 flex-1 items-start">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-gray-200/80 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow relative flex flex-col justify-between min-h-[220px]"
            >
              {/* Card Top Row */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  {/* Brand <-> Maglo */}
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-blue-50 text-[#137BFF] font-bold text-xs flex items-center justify-center border border-blue-200">
                      {item.logo}
                    </span>
                    <ArrowRightLeft className="w-3.5 h-3.5 text-gray-400" />
                    <span className="font-bold text-[14px] text-gray-800">
                      maglo
                    </span>
                  </div>

                  {item.dateTopRight && (
                    <div className="flex items-center gap-1 text-[12px] text-gray-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{item.dateTopRight}</span>
                    </div>
                  )}
                </div>

                {/* Integration Details */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-[16px] font-bold text-gray-900 leading-tight">
                      {item.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          item.status === "Active" ? "bg-[#10B981]" : "bg-gray-400"
                        }`}
                      ></span>
                      <span className="text-[12px] font-medium text-gray-600">
                        {item.status}
                      </span>
                    </div>
                  </div>

                  {/* External Link or Round Action Icon */}
                  {item.detailsLink ? (
                    <Link
                      href={item.detailsLink}
                      className="w-8 h-8 rounded-full bg-[#137BFF] hover:bg-[#0f6de3] text-white flex items-center justify-center transition shadow-sm"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <button className="w-8 h-8 rounded-full bg-[#137BFF] hover:bg-[#0f6de3] text-white flex items-center justify-center transition shadow-sm">
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {item.addedBy && (
                  <p className="text-[12px] text-gray-500 mt-2">
                    Added by: <span className="text-gray-700">{item.addedBy}</span>
                  </p>
                )}

                <p className="text-[12px] text-gray-500 mt-1">
                  Last Updated on:{" "}
                  <span className="text-gray-700">{item.lastUpdated}</span>
                </p>
              </div>

              {/* Card Bottom Area */}
              <div className="mt-4 pt-3 border-t border-gray-100">
                {item.hasDisconnect && (
                  <div className="flex justify-end">
                    <button
                      onClick={() => handleDisconnect(item.id)}
                      className="px-4 py-1.5 bg-[#EF4444] hover:bg-[#dc2626] text-white text-[12px] font-medium rounded-lg transition shadow-sm"
                    >
                      Disconnect
                    </button>
                  </div>
                )}

                {item.mappings && (
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 tracking-wider uppercase block mb-1.5">
                      {item.type === "Google Ads" ? "FORM MAPPINGS" : "MAPPINGS"}
                    </span>
                    <div className="space-y-1.5 text-[12px]">
                      <div>
                        <div className="flex items-center justify-between text-gray-700">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
                            <span>Active</span>
                          </span>
                          <span className="font-medium">
                            {item.mappings.active}/{item.mappings.total}
                          </span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-1 mt-1 overflow-hidden">
                          <div
                            className="bg-[#10B981] h-1 rounded-full"
                            style={{
                              width: `${(item.mappings.active / item.mappings.total) * 100}%`,
                            }}
                          ></div>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-gray-700">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#EF4444]"></span>
                            <span>Inactive</span>
                          </span>
                          <span className="font-medium">
                            {item.mappings.inactive}/{item.mappings.total}
                          </span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-1 mt-1 overflow-hidden">
                          <div
                            className="bg-[#EF4444] h-1 rounded-full"
                            style={{
                              width: `${(item.mappings.inactive / item.mappings.total) * 100}%`,
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer Watermark */}
        <div className="mt-12 text-center text-xs text-gray-400">
          © 2026 <span className="text-[#137BFF] font-medium">Converiqo. Powered by ORBIT Enterprise Technologies.</span> All Rights Reserved
        </div>
      </div>
    </div>
  );
}
