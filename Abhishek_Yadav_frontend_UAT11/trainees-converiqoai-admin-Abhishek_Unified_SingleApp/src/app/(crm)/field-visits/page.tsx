"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  MapPin,
  Search,
  RotateCw,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Navigation,
  Layers,
  Maximize2,
  Plus,
  Minus,
  Clock,
  Flag,
  Radio,
  FileText,
  User,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { FieldAgentLocation } from "@/types/crmOperations";
import crmOperationsService from "@/services/crmOperationsService";

export default function FieldVisitsPage() {
  const [agents, setAgents] = useState<FieldAgentLocation[]>([]);
  const [activeTab, setActiveTab] = useState<"Live Map" | "Agent Log">("Live Map");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");

  const loadFieldVisits = useCallback(async () => {
    try {
      const visits = await crmOperationsService.getFieldVisits({ limit: 100 });
      const byAgent = new Map<string, FieldAgentLocation>();
      visits.forEach((v, idx) => {
        const agentKey = v.agentUserId || `agent-${idx}`;
        const existing = byAgent.get(agentKey);
        const visitStatus: "Completed" | "Scheduled" | "In Progress" = v.checkOutTime
          ? "Completed"
          : "In Progress";
        const visitItem = {
          id: v.id,
          siteName: v.siteName,
          address: v.address || "",
          time: v.checkInTime ? new Date(v.checkInTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "",
          status: visitStatus,
        };
        if (existing) {
          existing.totalVisits += 1;
          existing.visits.push(visitItem);
        } else {
          byAgent.set(agentKey, {
            id: agentKey,
            agentId: v.agentUserId || `agent-${idx + 1}`,
            agentName: v.agentUserId || "Field Agent",
            location: v.address || v.siteName,
            coordinates: {
              lat: Number(v.checkInLat || v.targetLat || 28.6139),
              lng: Number(v.checkInLng || v.targetLng || 77.209),
            },
            lastSeen: v.checkInTime ? new Date(v.checkInTime).toLocaleString() : "Recently",
            status: v.checkOutTime ? "Offline" : "Active",
            totalVisits: 1,
            visits: [visitItem],
            routeHistory: [
              {
                id: v.id,
                stepNumber: 1,
                title: v.siteName,
                location: v.address || v.siteName,
                timestamp: v.checkInTime ? new Date(v.checkInTime).toLocaleTimeString() : "",
                accuracy: v.distanceMeters ? `${Math.round(v.distanceMeters)}m` : "GPS",
                speed: "0 km/h",
                isLive: !v.checkOutTime,
              },
            ],
          });
        }
      });
      const list = Array.from(byAgent.values());
      setAgents(list);
      if (list.length > 0) {
        setSelectedAgentId((prev) => prev || list[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch field visits:", err);
    }
  }, []);

  useEffect(() => {
    void loadFieldVisits();
  }, [loadFieldVisits]);

  useCrmRealtimeEvent(["crm.appointment.scheduled", "crm.task.created"], () => {
    void loadFieldVisits();
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isRouteActive, setIsRouteActive] = useState(false);
  const [mapType, setMapType] = useState<"Streets" | "Google" | "Satellite">("Streets");
  const [copiedCoord, setCopiedCoord] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(14);

  const selectedAgent = useMemo(() => {
    return agents.find((a) => a.id === selectedAgentId) || agents[0];
  }, [agents, selectedAgentId]);

  const filteredAgents = useMemo(() => {
    return agents.filter(
      (a) =>
        a.agentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.agentId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.location.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [agents, searchQuery]);

  const handleCopyCoordinates = () => {
    if (selectedAgent) {
      navigator.clipboard.writeText(
        `${selectedAgent.coordinates.lat}, ${selectedAgent.coordinates.lng}`
      );
      setCopiedCoord(true);
      setTimeout(() => setCopiedCoord(false), 2000);
    }
  };

  return (
    <div className="w-full text-[#1e293b] flex flex-col">
      {/* Universal Ribbon */}
      <CrmSectionTabs activeTab="Field Visits" />

      {/* Main Container */}
      <div className="flex-1 flex flex-col max-w-[1700px] w-full mx-auto px-4 py-3">
        {/* Top Header Tabs & Refresh Bar */}
        <div className="bg-white border border-[#e2e8f0] rounded-t-[4px] px-4 py-2.5 flex items-center justify-between border-b-0 shadow-2xs">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab("Live Map")}
              className={`text-[13px] font-semibold pb-1 border-b-2 flex items-center gap-2 transition-colors ${
                activeTab === "Live Map"
                  ? "border-[#2563eb] text-[#2563eb]"
                  : "border-transparent text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              Live Map
              <span className="text-[11px] bg-[#dbeafe] text-[#1d4ed8] font-bold px-1.5 py-0.2 rounded-full">
                {agents.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("Agent Log")}
              className={`text-[13px] font-semibold pb-1 border-b-2 transition-colors ${
                activeTab === "Agent Log"
                  ? "border-[#2563eb] text-[#2563eb]"
                  : "border-transparent text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              Agent Log
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadFieldVisits()}
            title="Refresh map telemetry"
            className="w-8 h-8 rounded-[4px] border border-[#e2e8f0] flex items-center justify-center text-[#64748b] hover:bg-[#f8fafc] transition-colors"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        {/* Route Selector Bar when Route History is Active */}
        {isRouteActive && (
          <div className="bg-[#f8fafc] border-x border-b border-[#e2e8f0] px-4 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-2">
              SELECT FIELD AGENT ROUTE
            </span>
            <div className="flex items-center gap-2">
              {agents.map((ag) => {
                const isCurrent = ag.id === selectedAgentId;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-[4px] text-[12px] font-medium border transition-colors ${
                      isCurrent
                        ? "bg-[#2563eb] text-white border-[#2563eb]"
                        : "bg-white text-[#334155] border-[#cbd5e1] hover:bg-[#f1f5f9]"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isCurrent ? "bg-white" : "bg-[#10b981]"
                      }`}
                    />
                    {ag.agentId}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Content Body */}
        {activeTab === "Live Map" ? (
          <div className="flex-1 bg-white border border-[#e2e8f0] rounded-b-[4px] flex overflow-hidden min-h-[640px] relative shadow-xs">
            {/* Left Agent Panel / Route Drawer */}
            <div
              className={`border-r border-[#e2e8f0] bg-white transition-all duration-200 flex flex-col ${
                isSidebarOpen ? "w-[380px]" : "w-0 overflow-hidden"
              }`}
            >
              {!isRouteActive ? (
                /* Mode 1: Search & Agent List + Selected Details */
                <div className="flex flex-col h-full">
                  {/* Search box */}
                  <div className="p-3 border-b border-[#f1f5f9]">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                      <input
                        type="text"
                        placeholder="Search by agent name, ID or place..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 text-[12px] border border-[#cbd5e1] rounded-[4px] focus:outline-none focus:border-[#2563eb]"
                      />
                    </div>
                  </div>

                  {/* Agent Cards */}
                  <div className="p-2 space-y-2 overflow-y-auto max-h-[220px] border-b border-[#f1f5f9]">
                    {filteredAgents.map((ag) => {
                      const isSel = ag.id === selectedAgentId;
                      const initials = ag.agentId
                        .split(" ")[0]
                        .substring(0, 2)
                        .toUpperCase();
                      return (
                        <div
                          key={ag.id}
                          onClick={() => setSelectedAgentId(ag.id)}
                          className={`p-2.5 rounded-[4px] border cursor-pointer transition-all flex items-center justify-between ${
                            isSel
                              ? "bg-[#eff6ff] border-[#93c5fd]"
                              : "bg-white border-[#e2e8f0] hover:bg-[#f8fafc]"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <div className="w-8 h-8 rounded-full bg-[#1e40af] text-white flex items-center justify-center font-bold text-[11px]">
                                {initials}
                              </div>
                              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] ring-2 ring-white absolute -bottom-0.5 -right-0.5" />
                            </div>
                            <div>
                              <div className="text-[13px] font-semibold text-[#0f172a]">
                                {ag.agentId}
                              </div>
                              <div className="text-[11px] text-[#64748b] flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-[#94a3b8]" />
                                {ag.location}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#94a3b8] shrink-0">
                            {ag.lastSeen}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Agent Detail Drawer */}
                  {selectedAgent && (
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#1e40af] text-white flex items-center justify-center font-bold text-[12px]">
                              {selectedAgent.agentId.substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <h3 className="text-[14px] font-bold text-[#0f172a]">
                                {selectedAgent.agentName}
                              </h3>
                              <span className="text-[11px] text-[#64748b]">
                                Agent {selectedAgent.agentId}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 text-[12px] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[#64748b]">Last Ping</span>
                            <span className="text-[#0f172a] font-medium">
                              {selectedAgent.lastSeen}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-[#64748b]">Coordinates</span>
                            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#2563eb]">
                              <span>
                                {selectedAgent.coordinates.lat},{" "}
                                {selectedAgent.coordinates.lng}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyCoordinates}
                                title="Copy Coordinates"
                                className="text-[#94a3b8] hover:text-[#2563eb]"
                              >
                                {copiedCoord ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <span className="text-[#64748b] block mb-1">
                              Address:
                            </span>
                            <div className="p-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-[4px] text-[12px] text-[#334155]">
                              {selectedAgent.location}
                            </div>
                          </div>

                          <div className="pt-2 flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-[12px] text-[#475569]">
                              <Navigation className="w-3.5 h-3.5 text-[#2563eb]" />
                              Route History
                            </span>
                            <span className="text-[11px] bg-[#eff6ff] text-[#2563eb] font-semibold px-2 py-0.5 rounded-[4px]">
                              {selectedAgent.routeHistory?.length || 23} locations
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 pt-4">
                        <button
                          type="button"
                          onClick={() => setIsRouteActive(true)}
                          className="flex-1 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold rounded-[4px] text-center transition-colors"
                        >
                          View Route & Visits
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const active = agents.find((a) => a.id === selectedAgentId) || agents[0];
                            const lat = active?.coordinates?.lat ?? 28.6139;
                            const lng = active?.coordinates?.lng ?? 77.209;
                            window.open(`https://www.google.com/maps?q=${lat},${lng}`, "_blank", "noopener,noreferrer");
                          }}
                          title="Open Full Map"
                          className="w-9 h-9 border border-[#cbd5e1] rounded-[4px] flex items-center justify-center text-[#475569] hover:bg-[#f8fafc]"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Mode 2: Active Stepped Route View */
                <div className="flex flex-col h-full">
                  <div className="p-3 border-b border-[#e2e8f0] bg-white flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#0f172a]">
                        <Navigation className="w-3.5 h-3.5 text-[#2563eb]" />
                        ACTIVE ROUTE
                      </div>
                      <span className="text-[10px] text-[#64748b] font-mono">
                        Session: {selectedAgent.sessionCode || "TR-ED38DB4EDE42"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsRouteActive(false)}
                      className="text-[11px] text-[#2563eb] hover:underline"
                    >
                      Close Route
                    </button>
                  </div>

                  {/* Stepped Route Points */}
                  <div className="p-3 overflow-y-auto space-y-4 flex-1">
                    {selectedAgent.routeHistory?.map((step) => (
                      <div key={step.id} className="relative flex gap-3 text-[12px]">
                        {/* Stepped Line & Marker */}
                        <div className="flex flex-col items-center">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] z-10 ${
                              step.stepNumber === 1
                                ? "bg-emerald-600 text-white"
                                : step.isLive
                                ? "bg-blue-600 text-white ring-4 ring-blue-100 animate-pulse"
                                : "bg-[#f1f5f9] text-[#475569] border border-[#cbd5e1]"
                            }`}
                          >
                            {step.stepNumber === 1 ? (
                              <Flag className="w-3 h-3" />
                            ) : step.isLive ? (
                              <Radio className="w-3 h-3" />
                            ) : (
                              step.stepNumber
                            )}
                          </div>
                          <div className="w-0.5 flex-1 bg-[#e2e8f0] my-1" />
                        </div>

                        {/* Step Details Box */}
                        <div
                          className={`flex-1 p-2.5 rounded-[4px] border space-y-1 ${
                            step.isLive
                              ? "bg-blue-50/50 border-blue-200"
                              : "bg-white border-[#e2e8f0]"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold text-[#0f172a] text-[12px]">
                              {step.title}
                            </h4>
                            {step.isLive && (
                              <span className="text-[9px] font-bold uppercase tracking-wider bg-blue-600 text-white px-1.5 py-0.2 rounded">
                                LIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#64748b] flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#94a3b8]" />
                            {step.location}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] flex items-center gap-2">
                            <span>{step.timestamp}</span>
                            <span>• {step.accuracy}</span>
                          </div>
                          <div className="text-[10px] text-[#64748b]">
                            • {step.speed}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Toggle Sidebar Button */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="absolute left-[380px] top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-[#2563eb] text-white flex items-center justify-center shadow-md hover:bg-[#1d4ed8] transition-all"
              style={{ left: isSidebarOpen ? "368px" : "8px" }}
            >
              {isSidebarOpen ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>

            {/* Right Map Canvas (Rendered High-fidelity SVG Map simulation) */}
            <div className="flex-1 bg-[#e5e7eb] relative overflow-hidden flex flex-col justify-between">
              {/* Map Floating Header */}
              <div className="absolute top-3 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
                {/* Active Focus Chip */}
                <div className="pointer-events-auto">
                  {selectedAgent && (
                    <span className="inline-flex items-center gap-1.5 bg-white border border-[#cbd5e1] px-3 py-1 rounded-[4px] text-[12px] font-medium text-[#1e293b] shadow-xs">
                      Live Position: {selectedAgent.location}
                      {isRouteActive && (
                        <span className="ml-2 bg-blue-100 text-blue-800 text-[10px] px-1.5 py-0.5 rounded font-bold">
                          23 Route Points
                        </span>
                      )}
                    </span>
                  )}
                </div>

                {/* Map Layer Controls */}
                <div className="pointer-events-auto flex items-center gap-1 bg-white border border-[#cbd5e1] rounded-[4px] p-0.5 shadow-xs text-[11px]">
                  {(["Streets", "Google", "Satellite"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setMapType(mode)}
                      className={`px-2.5 py-1 rounded-[2px] font-medium transition-colors ${
                        mapType === mode
                          ? "bg-[#2563eb] text-white"
                          : "text-[#475569] hover:bg-[#f1f5f9]"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setZoomLevel(14)}
                    className="flex items-center gap-1 px-2 py-1 text-[#475569] hover:bg-[#f1f5f9] rounded-[2px] ml-1 border-l border-[#e2e8f0]"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Fit All
                  </button>
                </div>
              </div>

              {/* Realistic Map Canvas representation showing Noida Sector 16 & DND Flyway */}
              <div className="w-full h-full relative select-none">
                <svg
                  className="w-full h-full object-cover"
                  viewBox="0 0 1000 650"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <defs>
                    <pattern
                      id="grid"
                      width="50"
                      height="50"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 50 0 L 0 0 0 50"
                        fill="none"
                        stroke="#f1f5f9"
                        strokeWidth="1"
                      />
                    </pattern>
                  </defs>

                  {/* Land Background */}
                  <rect width="1000" height="650" fill="#f8fafc" />
                  <rect width="1000" height="650" fill="url(#grid)" />

                  {/* Green Park Areas */}
                  <polygon
                    points="60,320 220,380 200,560 50,540"
                    fill="#dcfce7"
                    opacity="0.8"
                  />
                  <polygon
                    points="780,180 920,240 890,380 750,320"
                    fill="#dcfce7"
                    opacity="0.8"
                  />

                  {/* Water Body (Yamuna side canal) */}
                  <path
                    d="M 80,480 Q 150,510 210,540 Q 240,580 270,640"
                    stroke="#bfdbfe"
                    strokeWidth="28"
                    fill="none"
                    strokeLinecap="round"
                  />

                  {/* Primary Roads & Highways (DND Flyway, Dadri Road, Vijyant Thapar Marg) */}
                  <path
                    d="M -50,150 L 500,680"
                    stroke="#fda4af"
                    strokeWidth="22"
                    fill="none"
                  />
                  <path
                    d="M -50,150 L 500,680"
                    stroke="#fff"
                    strokeWidth="16"
                    fill="none"
                  />
                  <path
                    d="M 280,0 L 980,500"
                    stroke="#fed7aa"
                    strokeWidth="18"
                    fill="none"
                  />
                  <path
                    d="M 280,0 L 980,500"
                    stroke="#fff"
                    strokeWidth="12"
                    fill="none"
                  />

                  {/* Secondary Streets */}
                  <path
                    d="M 120,50 L 800,520"
                    stroke="#cbd5e1"
                    strokeWidth="8"
                    fill="none"
                  />
                  <path
                    d="M 520,80 L 300,500"
                    stroke="#cbd5e1"
                    strokeWidth="8"
                    fill="none"
                  />
                  <path
                    d="M 680,140 L 450,550"
                    stroke="#cbd5e1"
                    strokeWidth="6"
                    fill="none"
                  />

                  {/* Sector Blocks */}
                  <rect
                    x="480"
                    y="180"
                    width="110"
                    height="80"
                    fill="#e2e8f0"
                    rx="4"
                    opacity="0.6"
                  />
                  <text
                    x="535"
                    y="225"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="12"
                    fontWeight="bold"
                  >
                    Sector 16
                  </text>

                  <rect
                    x="350"
                    y="320"
                    width="100"
                    height="70"
                    fill="#e2e8f0"
                    rx="4"
                    opacity="0.6"
                  />
                  <text
                    x="400"
                    y="360"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    Sector 15A
                  </text>

                  {/* Landmarks */}
                  <text
                    x="560"
                    y="160"
                    fill="#475569"
                    fontSize="10"
                    fontWeight="500"
                  >
                    RMSI India Pvt Ltd
                  </text>
                  <text
                    x="690"
                    y="210"
                    fill="#475569"
                    fontSize="10"
                    fontWeight="500"
                  >
                    Ansumiti Technosoft
                  </text>
                  <text
                    x="450"
                    y="450"
                    fill="#475569"
                    fontSize="10"
                    fontWeight="500"
                  >
                    Apeejay School Sector 16A
                  </text>

                  {/* Field Agent Route Polyline if active */}
                  {isRouteActive && (
                    <polyline
                      points="420,440 450,400 480,350 510,310 540,280 570,250 600,230"
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="4"
                      strokeDasharray="6,4"
                    />
                  )}

                  {/* Agent Location Pin & Pulse (Sector 16 Dadri) */}
                  <g transform="translate(600, 230)">
                    {/* Radar Pulse */}
                    <circle
                      cx="0"
                      cy="0"
                      r="28"
                      fill="#2563eb"
                      opacity="0.15"
                      className="animate-ping"
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r="16"
                      fill="#2563eb"
                      opacity="0.3"
                    />
                    {/* Outer Circle */}
                    <circle
                      cx="0"
                      cy="0"
                      r="12"
                      fill="#059669"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="bold"
                    >
                      TS
                    </text>

                    {/* Agent Pill Badge below pin */}
                    <g transform="translate(0, 22)">
                      <rect
                        x="-30"
                        y="0"
                        width="60"
                        height="18"
                        rx="4"
                        fill="#0f172a"
                      />
                      <text
                        x="0"
                        y="12"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="600"
                      >
                        Testing
                      </text>
                    </g>
                  </g>
                </svg>

                {/* Floating Map Popup Card for Senior Field Specialist */}
                <div
                  className="absolute z-10 bg-white border border-[#cbd5e1] rounded-[4px] p-3 shadow-lg w-[260px]"
                  style={{ top: "180px", left: "620px" }}
                >
                  <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-1.5 mb-2">
                    <span className="font-bold text-[13px] text-[#0f172a]">
                      Senior Field Specialist
                    </span>
                    <span className="text-[10px] font-mono text-[#64748b] bg-[#f1f5f9] px-1.5 py-0.5 rounded">
                      #1694
                    </span>
                  </div>
                  <div className="text-[11px] space-y-1 text-[#475569]">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#94a3b8]" />
                      <span>Last Seen: 14d ago</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      <span>Location: Noida, Dadri, UP</span>
                    </div>
                  </div>
                </div>

                {/* Zoom Controls at bottom right */}
                <div className="absolute bottom-4 right-4 z-10 flex flex-col bg-white border border-[#cbd5e1] rounded-[4px] shadow-xs overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(z + 1, 18))}
                    className="w-8 h-8 flex items-center justify-center text-[#334155] hover:bg-[#f8fafc] border-b border-[#e2e8f0]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(z - 1, 10))}
                    className="w-8 h-8 flex items-center justify-center text-[#334155] hover:bg-[#f8fafc]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Tab 2: Agent Log Tab */
          <div className="flex-1 bg-white border border-[#e2e8f0] rounded-b-[4px] p-4 shadow-xs">
            <h2 className="text-[14px] font-bold text-[#0f172a] mb-3">
              Field Visits and Site Logs
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px] border-collapse">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#475569] font-semibold">
                    <th className="py-2.5 px-3">Agent</th>
                    <th className="py-2.5 px-3">Site Destination</th>
                    <th className="py-2.5 px-3">Address</th>
                    <th className="py-2.5 px-3">Check-in Time</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {agents.flatMap((ag) =>
                    ag.visits.map((v) => (
                      <tr key={v.id} className="hover:bg-[#f8fafc]">
                        <td className="py-2.5 px-3 font-medium text-[#0f172a]">
                          {ag.agentId} ({ag.agentName})
                        </td>
                        <td className="py-2.5 px-3 text-[#2563eb] font-medium">
                          {v.siteName}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b]">{v.address}</td>
                        <td className="py-2.5 px-3 text-[#64748b]">{v.time}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              v.status === "Completed"
                                ? "bg-emerald-50 text-emerald-700"
                                : v.status === "In Progress"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-[12px] text-[#94a3b8] py-3">
          © 2026 Converiqo. Powered by ORBIT Enterprise Technologies. All Rights Reserved
        </div>
      </div>
    </div>
  );
}
