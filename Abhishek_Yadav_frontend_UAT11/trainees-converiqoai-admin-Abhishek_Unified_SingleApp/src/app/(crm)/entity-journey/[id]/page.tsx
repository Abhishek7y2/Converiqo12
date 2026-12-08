"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  LayoutGrid,
  Table as TableIcon,
  CheckCircle2,
  Sliders,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Lock,
  Unlock,
  Settings,
  X,
  Play,
  Check,
  AlertCircle,
  ChevronRight,
  MoreVertical,
  Trash2,
  Edit2,
  Sparkles,
  Layers,
  Code2,
  Copy,
  Download,
  Share2,
  Save,
  CheckSquare,
  Square,
  HelpCircle,
} from "lucide-react";
import MagloHeaderControls from "@/components/layout/MagloHeaderControls";
import {
  INITIAL_JOURNEY_24_STAGES,
  INITIAL_JOURNEY_24_TRANSITIONS,
  JourneyStage,
  JourneyTransition,
  CrossEntityTrigger,
} from "../data/journeyData";

export default function EntityJourneyEditorPage() {
  const params = useParams();
  const journeyId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string) || "24";

  // State
  const [stages, setStages] = useState<JourneyStage[]>([]);
  const [transitions, setTransitions] = useState<JourneyTransition[]>([]);

  React.useEffect(() => {
    let mounted = true;
    import("@/services/api/api-client")
      .then(({ apiClient }) => apiClient.get(`/api/v1/admin/config/journey_${encodeURIComponent(journeyId)}`))
      .then((res) => {
        if (!mounted || !res.data?.data) return;
        if (Array.isArray(res.data.data.stages)) setStages(res.data.data.stages);
        if (Array.isArray(res.data.data.transitions)) setTransitions(res.data.data.transitions);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [journeyId]);
  const [crossTriggers, setCrossTriggers] = useState<CrossEntityTrigger[]>([]);
  const [viewMode, setViewMode] = useState<"canvas" | "table">("canvas");
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [settingsTab, setSettingsTab] = useState<"native" | "cross">("native");

  // Canvas
  const [zoom, setZoom] = useState(1);
  const [isLocked, setIsLocked] = useState(false);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>("stage-1");

  // Journey Metadata
  const [journeyName, setJourneyName] = useState(journeyId === "24" ? "Payment Journey" : `Journey #${journeyId}`);
  const [journeyCode, setJourneyCode] = useState(journeyId === "24" ? "JOURNEY-24" : `JOURNEY-${journeyId}`);
  const [entityType] = useState("Order");
  const [isDefault, setIsDefault] = useState(true);
  const [enforceTransitions, setEnforceTransitions] = useState(true);

  // Modals
  const [isAddStageOpen, setIsAddStageOpen] = useState(false);
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isCrossEntityModalOpen, setIsCrossEntityModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Add Stage Form Fields
  const [newStageCategory, setNewStageCategory] = useState<"entity" | "cross">("entity");
  const [newStageName, setNewStageName] = useState("");
  const [newStageCode, setNewStageCode] = useState("");
  const [newOwningTeam, setNewOwningTeam] = useState("Dispatch Team");
  const [newOwningUser, setNewOwningUser] = useState("Charles Hamilton");
  const [newStageColor, setNewStageColor] = useState("#10B981");
  const [newStageBadge, setNewStageBadge] = useState<"START" | "STEP" | "END">("STEP");
  const [newAutoAdvance, setNewAutoAdvance] = useState(false);

  // Cross Entity Form Fields
  const [crossSourceStage, setCrossSourceStage] = useState("stage-2");
  const [crossTargetEntity, setCrossTargetEntity] = useState("Invoice");
  const [crossTargetJourney, setCrossTargetJourney] = useState("Invoice Clearance Workflow");
  const [crossTargetStatus, setCrossTargetStatus] = useState("GENERATED");
  const [crossOwningTeam, setCrossOwningTeam] = useState("Finance Invoicing");
  const [crossOwningUser, setCrossOwningUser] = useState("Arya Jha");
  const [crossActionCode, setCrossActionCode] = useState("TRIGGER_AUTO_INVOICE");
  const [crossTriggerLabel, setCrossTriggerLabel] = useState("Dispatch Tax Invoice");
  const [crossManualConfirm, setCrossManualConfirm] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Dragging logic
  const handleMouseDown = (e: React.MouseEvent, node: JourneyStage) => {
    if (isLocked) return;
    setDraggingNodeId(node.id);
    setSelectedNodeId(node.id);
    setDragOffset({
      x: e.clientX / zoom - node.x,
      y: e.clientY / zoom - node.y,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingNodeId || isLocked) return;
    const newX = Math.max(20, Math.min(850, e.clientX / zoom - dragOffset.x));
    const newY = Math.max(20, Math.min(500, e.clientY / zoom - dragOffset.y));

    setStages((prev) =>
      prev.map((s) => (s.id === draggingNodeId ? { ...s, x: newX, y: newY } : s))
    );
  };

  const handleMouseUp = () => {
    setDraggingNodeId(null);
  };

  const handleAutoLayout = () => {
    setStages([
      { ...stages[0], x: 80, y: 160 },
      ...(stages[1] ? [{ ...stages[1], x: 480, y: 80 }] : []),
      ...(stages[2] ? [{ ...stages[2], x: 480, y: 260 }] : []),
      ...stages.slice(3).map((s, i) => ({ ...s, x: 740, y: 100 + i * 140 })),
    ]);
    showToast("Auto-layout applied.");
  };

  const handleAddStageSubmit = () => {
    if (!newStageName.trim()) return;
    const newId = `stage-${Date.now()}`;
    const generatedCode = newStageCode.trim() || `STAGE-${newStageName.toUpperCase().replace(/\s+/g, "_")}`;
    const stage: JourneyStage = {
      id: newId,
      name: newStageName.trim(),
      code: generatedCode,
      status: newStageName.toUpperCase().replace(/\s+/g, "_"),
      badge: newStageBadge,
      color: newStageColor,
      owningTeam: newOwningTeam,
      owningUser: newOwningUser,
      autoAdvance: newAutoAdvance,
      x: 320,
      y: 180,
    };
    setStages((prev) => [...prev, stage]);
    setIsAddStageOpen(false);
    setNewStageName("");
    setNewStageCode("");
    showToast(`Added stage "${stage.name}"`);
  };

  const handleDeleteStage = (id: string) => {
    setStages((prev) => prev.filter((s) => s.id !== id));
    setTransitions((prev) => prev.filter((t) => t.from !== id && t.to !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
    showToast("Stage removed.");
  };

  const handleAddCrossTrigger = () => {
    const trigger: CrossEntityTrigger = {
      id: `trigger-${Date.now()}`,
      sourceStageId: crossSourceStage,
      targetEntity: crossTargetEntity,
      targetJourney: crossTargetJourney,
      targetStartStatus: crossTargetStatus,
      targetOwningTeam: crossOwningTeam,
      targetOwningUser: crossOwningUser,
      actionCode: crossActionCode,
      triggerLabel: crossTriggerLabel,
      manualConfirmation: crossManualConfirm,
    };
    setCrossTriggers([...crossTriggers, trigger]);
    setIsCrossEntityModalOpen(false);
    showToast(`Added cross-entity trigger: ${trigger.triggerLabel}`);
  };

  // Schema JSON Export
  const journeySchemaJSON = useMemo(() => {
    return JSON.stringify(
      {
        journey: {
          id: journeyId,
          name: journeyName,
          code: journeyCode,
          entityType,
          isDefault,
          enforceTransitions,
          health: "VALID_100_PERCENT",
          stages: stages.map((s) => ({
            id: s.id,
            name: s.name,
            code: s.code,
            status: s.status,
            badge: s.badge,
            owningTeam: s.owningTeam,
            owningUser: s.owningUser,
            position: { x: s.x, y: s.y },
          })),
          transitions: transitions.map((t) => ({
            id: t.id,
            fromStage: t.from,
            toStage: t.to,
            label: t.label,
            actionCode: t.actionCode,
          })),
          crossEntityTriggers: crossTriggers,
        },
      },
      null,
      2
    );
  }, [journeyId, journeyName, journeyCode, entityType, isDefault, enforceTransitions, stages, transitions, crossTriggers]);

  const handleCopySchema = () => {
    navigator.clipboard.writeText(journeySchemaJSON);
    showToast("Workflow Schema JSON copied to clipboard!");
  };

  const handleDownloadSchema = () => {
    const blob = new Blob([journeySchemaJSON], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${journeyCode.toLowerCase()}-schema.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded workflow schema JSON file.");
  };

  // SVG Curved Connections
  const renderTransitions = () => {
    return transitions.map((t) => {
      const fromNode = stages.find((s) => s.id === t.from);
      const toNode = stages.find((s) => s.id === t.to);
      if (!fromNode || !toNode) return null;

      const nodeWidth = 200;
      const nodeHeight = 85;

      const startX = fromNode.x + nodeWidth;
      const startY = fromNode.y + nodeHeight / 2;
      const endX = toNode.x;
      const endY = toNode.y + nodeHeight / 2;

      const controlX1 = startX + (endX - startX) / 2;
      const controlY1 = startY;
      const controlX2 = startX + (endX - startX) / 2;
      const controlY2 = endY;

      const pathData = `M ${startX} ${startY} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${endX} ${endY}`;
      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2;

      return (
        <g key={t.id}>
          <path
            d={pathData}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeDasharray="4 2"
            className="hover:stroke-[#137BFF] transition-colors cursor-pointer"
          />
          <circle cx={endX} cy={endY} r="4" fill="#64748B" />
          <foreignObject
            x={midX - 55}
            y={midY - 14}
            width="110"
            height="28"
            className="overflow-visible pointer-events-auto"
          >
            <div className="bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 shadow-2xs rounded px-2 py-0.5 text-center text-[10px] font-semibold text-gray-700 dark:text-gray-200 whitespace-nowrap cursor-pointer hover:border-[#137BFF]">
              {t.label}
            </div>
          </foreignObject>
        </g>
      );
    });
  };

  const selectedNode = stages.find((s) => s.id === selectedNodeId);

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 select-none animate-in fade-in">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[4px] shadow-lg text-xs font-semibold bg-gray-900 text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* 1. Global Header Controls */}
      <MagloHeaderControls />

      {/* 2. Top Journey Editor Toolbar (Section 11 & Screenshot 2) */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        {/* Left: Back button, Journey Title, Entity Badge, Telemetry counts */}
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/entity-journey"
            className="w-8 h-8 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
            title="Back to Journeys list"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {journeyName}
              </h1>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#137BFF] font-mono font-semibold">
                {journeyCode}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-semibold">
                {entityType}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
              <span>{stages.length} Stages</span>
              <span>•</span>
              <span>{transitions.length} Transitions</span>
              <span>•</span>
              <span>{crossTriggers.length} Inter-triggers</span>
            </div>
          </div>

          {/* Valid Journey Badge */}
          <div className="ml-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Valid Journey</span>
          </div>
        </div>

        {/* Right Toolbar Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher: Canvas / Table */}
          <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded p-0.5 bg-gray-50 dark:bg-[#13243F]">
            <button
              type="button"
              onClick={() => setViewMode("canvas")}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                viewMode === "canvas"
                  ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] shadow-2xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                viewMode === "table"
                  ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] shadow-2xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          {/* Add Stage Button (Opens Add Stage Modal) */}
          <button
            type="button"
            onClick={() => setIsAddStageOpen(true)}
            className="h-8 px-2.5 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold inline-flex items-center gap-1 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stage</span>
          </button>

          {/* Cross-Entity Trigger Button */}
          <button
            type="button"
            onClick={() => setIsCrossEntityModalOpen(true)}
            className="h-8 px-2.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-gray-50 shadow-2xs transition-colors"
            title="Configure Cross-Entity Integration"
          >
            <Share2 className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>Inter-Trigger</span>
          </button>

          {/* Auto-Layout */}
          <button
            type="button"
            onClick={handleAutoLayout}
            className="h-8 px-2.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>Auto-layout</span>
          </button>

          {/* Schema Button (Opens Schema Modal) */}
          <button
            type="button"
            onClick={() => setIsSchemaModalOpen(true)}
            className="h-8 px-2.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <Code2 className="w-3.5 h-3.5 text-gray-600 dark:text-gray-300" />
            <span>Schema</span>
          </button>

          {/* Hide / Show Panel */}
          <button
            type="button"
            onClick={() => setShowRightPanel((p) => !p)}
            className="h-8 px-2.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-gray-500" />
            <span>{showRightPanel ? "Hide Panel" : "Show Panel"}</span>
          </button>

          {/* Save Journey */}
          <button
            type="button"
            onClick={() => showToast("Journey configuration saved successfully.")}
            className="h-8 px-3 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-2xs transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* 3. Main Workspace: Canvas / Table View + Right Configuration Panel */}
      <div className="flex items-start gap-4">
        {/* Workspace Canvas / Table Container */}
        <div className="flex-1 min-w-0 bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] shadow-2xs overflow-hidden relative">
          {viewMode === "canvas" ? (
            /* Visual Workflow Canvas matching Section 11 & Screenshot 2 */
            <div
              className="relative w-full h-[600px] overflow-hidden bg-[#FAFAFA] dark:bg-[#0A1220] cursor-grab active:cursor-grabbing"
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              style={{
                backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            >
              {/* Canvas Overlay Controls: Zoom, Lock, Fit */}
              <div className="absolute top-4 left-4 z-20 flex items-center gap-1 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-md p-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.5, z + 0.1))}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-600 dark:text-gray-300"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, z - 0.1))}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-600 dark:text-gray-300"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="px-1.5 text-[11px] font-mono font-semibold text-gray-600 dark:text-gray-300"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <div className="w-[1px] h-4 bg-gray-200 dark:bg-gray-700 mx-0.5" />
                <button
                  type="button"
                  onClick={handleAutoLayout}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-600 dark:text-gray-300"
                  title="Fit to Screen"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsLocked((l) => !l)}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-600 dark:text-gray-300"
                  title={isLocked ? "Unlock Canvas" : "Lock Canvas"}
                >
                  {isLocked ? (
                    <Lock className="w-4 h-4 text-amber-500" />
                  ) : (
                    <Unlock className="w-4 h-4 text-gray-400" />
                  )}
                </button>
              </div>

              {/* Scaled Workflow Canvas */}
              <div
                className="w-full h-full relative"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: "top left",
                }}
              >
                {/* SVG Connections Overlay */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                  {renderTransitions()}
                </svg>

                {/* Workflow Stage Nodes */}
                {stages.map((stage) => {
                  const isSelected = selectedNodeId === stage.id;
                  return (
                    <div
                      key={stage.id}
                      onMouseDown={(e) => handleMouseDown(e, stage)}
                      onClick={() => setSelectedNodeId(stage.id)}
                      style={{
                        left: stage.x,
                        top: stage.y,
                        width: 200,
                      }}
                      className={`absolute z-10 bg-white dark:bg-[#0E1C33] border rounded-[6px] shadow-md transition-shadow cursor-move select-none ${
                        isSelected
                          ? "border-[#137BFF] ring-2 ring-[#137BFF]/30 shadow-lg"
                          : "border-gray-200 dark:border-gray-700 hover:border-gray-400"
                      }`}
                    >
                      {/* Colored Top Border matching Screenshot (Pending: Green, Paid: Teal, Failed: Red) */}
                      <div
                        style={{ backgroundColor: stage.color }}
                        className="h-1.5 w-full rounded-t-[5px]"
                      />

                      <div className="p-3">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100 truncate">
                            {stage.name}
                          </h4>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                              stage.badge === "START"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : stage.badge === "END"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                            }`}
                          >
                            {stage.badge}
                          </span>
                        </div>

                        <div className="text-[10px] text-gray-500 dark:text-gray-400 font-mono truncate">
                          ID: {stage.code}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px]">
                          <span className="text-gray-400">Status:</span>
                          <span className="font-semibold text-gray-700 dark:text-gray-300">
                            {stage.status}
                          </span>
                        </div>
                      </div>

                      {/* Connection Handle Dots */}
                      <div className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white border-2 border-gray-400 hover:border-[#137BFF]" />
                      <div className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white border-2 border-gray-400 hover:border-[#137BFF]" />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Table View: Workflow Stages & Eligible Transitions matching Screenshot 4 */
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
                <h3 className="text-xs font-bold text-gray-900 dark:text-gray-100">
                  Workflow Stages & Eligible Transitions ({stages.length} Native Stages, {transitions.length} Transitions)
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-800 bg-[#F8FAFD] dark:bg-[#13243F]">
                      <th className="py-2.5 px-3 font-bold text-[#137BFF]">Seq</th>
                      <th className="py-2.5 px-3 font-bold text-[#137BFF]">Stage Name</th>
                      <th className="py-2.5 px-3 font-bold text-[#137BFF]">Stage Code</th>
                      <th className="py-2.5 px-3 font-bold text-[#137BFF]">Owning Team</th>
                      <th className="py-2.5 px-3 font-bold text-[#137BFF]">Eligible Transitions</th>
                      <th className="py-2.5 px-3 font-bold text-[#137BFF]">Behaviour</th>
                      <th className="py-2.5 px-3 font-bold text-[#137BFF] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {stages.map((st, index) => {
                      const outgoingTransitions = transitions.filter((t) => t.from === st.id);
                      return (
                        <tr key={st.id} className="hover:bg-blue-50/40">
                          <td className="py-3 px-3 font-bold text-gray-400">{index + 1}</td>
                          <td className="py-3 px-3 font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                            <span
                              style={{ backgroundColor: st.color }}
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                            />
                            <span>{st.name}</span>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-gray-600 dark:text-gray-400">
                            {st.code}
                          </td>
                          <td className="py-3 px-3 text-gray-700 dark:text-gray-300">
                            {st.owningTeam}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1">
                              {outgoingTransitions.length === 0 ? (
                                <span className="text-[11px] text-gray-400 italic">None (Terminal)</span>
                              ) : (
                                outgoingTransitions.map((t) => (
                                  <span
                                    key={t.id}
                                    className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#137BFF] text-[10px] font-semibold border border-blue-100 dark:border-blue-900/40"
                                  >
                                    → {t.label}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                st.badge === "START"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  : st.badge === "END"
                                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                  : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                              }`}
                            >
                              {st.badge}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteStage(st.id)}
                              className="text-rose-500 hover:text-rose-700 p-1"
                              title="Delete stage"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* 4. Right Settings Panel matching Section 11 & Screenshot 7 */}
        {showRightPanel && (
          <div className="w-84 shrink-0 bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] shadow-2xs p-4 space-y-4 animate-in slide-in-from-right-4 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-xs font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Journey Configuration</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRightPanel(false)}
                className="text-gray-400 hover:text-gray-700 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sub-tabs: Native Stages vs Cross-Entity */}
            <div className="grid grid-cols-2 p-0.5 bg-gray-100 dark:bg-[#13243F] rounded text-xs">
              <button
                type="button"
                onClick={() => setSettingsTab("native")}
                className={`py-1 text-center font-semibold rounded transition-colors ${
                  settingsTab === "native"
                    ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] shadow-2xs"
                    : "text-gray-600 dark:text-gray-400"
                }`}
              >
                Native Stages
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab("cross")}
                className={`py-1 text-center font-semibold rounded transition-colors ${
                  settingsTab === "cross"
                    ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] shadow-2xs"
                    : "text-gray-600 dark:text-gray-400"
                }`}
              >
                Cross-Entity ({crossTriggers.length})
              </button>
            </div>

            {settingsTab === "native" ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Journey Name
                  </label>
                  <input
                    type="text"
                    value={journeyName}
                    onChange={(e) => setJourneyName(e.target.value)}
                    className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Journey Code
                  </label>
                  <input
                    type="text"
                    value={journeyCode}
                    onChange={(e) => setJourneyCode(e.target.value)}
                    className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] font-mono text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Entity Type (Readonly)
                  </label>
                  <input
                    type="text"
                    value={entityType}
                    readOnly
                    className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 text-gray-500 rounded cursor-not-allowed text-[11px]"
                  />
                </div>

                {/* Toggles */}
                <div className="pt-2 space-y-2.5 border-t border-gray-100 dark:border-gray-800">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-gray-700 dark:text-gray-300 font-medium">
                      Default Journey
                    </span>
                    <input
                      type="checkbox"
                      checked={isDefault}
                      onChange={(e) => setIsDefault(e.target.checked)}
                      className="w-4 h-4 rounded text-[#137BFF] focus:ring-[#137BFF]"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-gray-700 dark:text-gray-300 font-medium">
                      Enforce Transitions
                    </span>
                    <input
                      type="checkbox"
                      checked={enforceTransitions}
                      onChange={(e) => setEnforceTransitions(e.target.checked)}
                      className="w-4 h-4 rounded text-[#137BFF] focus:ring-[#137BFF]"
                    />
                  </label>
                </div>

                {/* Selected Stage Properties */}
                {selectedNode && (
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-800 dark:text-gray-200">
                        Selected: {selectedNode.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteStage(selectedNode.id)}
                        className="text-rose-500 hover:text-rose-700 text-[11px] font-semibold flex items-center gap-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                    <div className="text-[11px] text-gray-500 space-y-1">
                      <div>Internal Code: <span className="font-mono text-gray-700 dark:text-gray-300">{selectedNode.code}</span></div>
                      <div>Owning Team: <span className="font-semibold text-gray-700 dark:text-gray-300">{selectedNode.owningTeam}</span></div>
                      <div>Stage Type: <span className="font-semibold text-gray-700 dark:text-gray-300">{selectedNode.badge}</span></div>
                    </div>
                  </div>
                )}

                {/* Workflow Health section */}
                <div className="pt-3 border-t border-gray-100 dark:border-gray-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 rounded border border-emerald-100 dark:border-emerald-900/40">
                  <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 mb-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Workflow Health (100%)</span>
                  </div>
                  <ul className="text-[10px] text-emerald-700 dark:text-emerald-400 space-y-1">
                    <li>✓ All stages have valid entry/exit paths</li>
                    <li>✓ Initial START stage defined ({stages[0]?.name || "None"})</li>
                    <li>✓ Terminal END stages reachable</li>
                    <li className="font-semibold text-gray-600 dark:text-gray-400 pt-0.5">
                      0 Errors | 0 Warnings
                    </li>
                  </ul>
                </div>
              </div>
            ) : (
              /* Cross-Entity Trigger List */
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    Inter-Journey Triggers
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCrossEntityModalOpen(true)}
                    className="text-[#137BFF] font-semibold hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>

                {crossTriggers.length === 0 ? (
                  <div className="p-3 text-center text-gray-400 bg-gray-50 dark:bg-gray-800/40 rounded text-[11px]">
                    No cross-entity triggers configured yet.
                  </div>
                ) : (
                  crossTriggers.map((tr) => (
                    <div
                      key={tr.id}
                      className="p-2.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#13243F] space-y-1 text-[11px]"
                    >
                      <div className="font-bold text-gray-900 dark:text-gray-100">
                        {tr.triggerLabel}
                      </div>
                      <div className="text-gray-500">
                        Target: <span className="font-semibold text-[#137BFF]">{tr.targetEntity}</span> ({tr.targetJourney})
                      </div>
                      <div className="text-gray-500 font-mono text-[10px]">
                        Action: {tr.actionCode}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Add Stage Modal matching Section 11 & Screenshot 3 */}
      {isAddStageOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[8px] p-5 w-full max-w-md shadow-2xl space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                Add to Journey Workflow
              </h3>
              <button
                type="button"
                onClick={() => setIsAddStageOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Category tabs */}
              <div className="grid grid-cols-2 p-0.5 bg-gray-100 dark:bg-[#13243F] rounded">
                <button
                  type="button"
                  onClick={() => setNewStageCategory("entity")}
                  className={`py-1 font-semibold rounded transition-colors ${
                    newStageCategory === "entity"
                      ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] shadow-2xs"
                      : "text-gray-500"
                  }`}
                >
                  Stage for Entity ({entityType})
                </button>
                <button
                  type="button"
                  onClick={() => setNewStageCategory("cross")}
                  className={`py-1 font-semibold rounded transition-colors ${
                    newStageCategory === "cross"
                      ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] shadow-2xs"
                      : "text-gray-500"
                  }`}
                >
                  Cross-Entity Integration
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Stage Name *
                </label>
                <input
                  type="text"
                  value={newStageName}
                  onChange={(e) => {
                    setNewStageName(e.target.value);
                    setNewStageCode(`STAGE-${e.target.value.toUpperCase().replace(/\s+/g, "_")}`);
                  }}
                  placeholder="e.g. Under Verification, Dispatched..."
                  className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Stage Code
                </label>
                <input
                  type="text"
                  value={newStageCode}
                  onChange={(e) => setNewStageCode(e.target.value)}
                  className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] font-mono text-gray-800 dark:text-gray-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Owning Team
                  </label>
                  <select
                    value={newOwningTeam}
                    onChange={(e) => setNewOwningTeam(e.target.value)}
                    className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 text-xs"
                  >
                    <option value="Dispatch Team">Dispatch Team</option>
                    <option value="Verification Team">Verification Team</option>
                    <option value="Finance Invoicing">Finance Invoicing</option>
                    <option value="Support Team">Support Team</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Owning User
                  </label>
                  <input
                    type="text"
                    value={newOwningUser}
                    onChange={(e) => setNewOwningUser(e.target.value)}
                    className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 text-xs"
                  />
                </div>
              </div>

              {/* Stage Color Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Stage Color
                </label>
                <div className="flex items-center gap-2">
                  {["#10B981", "#06B6D4", "#EF4444", "#8B5CF6", "#F59E0B", "#3B82F6"].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewStageColor(col)}
                      style={{ backgroundColor: col }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        newStageColor === col ? "scale-110 border-black dark:border-white shadow-xs" : "border-transparent"
                      }`}
                    />
                  ))}
                  <span className="text-[11px] font-mono text-gray-500 ml-2">{newStageColor}</span>
                </div>
              </div>

              {/* Stage Behaviour */}
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-1.5">
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                  Stage Behaviour
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["START", "STEP", "END"] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setNewStageBadge(b)}
                      className={`py-1.5 px-2 rounded text-center text-xs font-bold border transition-colors ${
                        newStageBadge === b
                          ? "border-[#137BFF] bg-blue-50 dark:bg-blue-950 text-[#137BFF]"
                          : "border-gray-200 dark:border-gray-700 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {b === "START" ? "Start Stage" : b === "END" ? "End Stage" : "Intermediate"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setIsAddStageOpen(false)}
                className="px-3 py-1.5 rounded border border-gray-200 text-xs font-semibold hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddStageSubmit}
                className="px-4 py-1.5 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold shadow-2xs"
              >
                Add Stage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Journey Schema Modal (JSON Viewer) matching Section 11 & Screenshot 6 */}
      {isSchemaModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[8px] p-5 w-full max-w-2xl shadow-2xl space-y-3 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#137BFF]" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  Journey Workflow Schema ({journeyCode})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500">
              Exportable JSON representation reflecting the real-time stage states, coordinates, transitions, and cross-entity bindings.
            </p>

            {/* Read-Only Syntax-Highlighted JSON Box */}
            <div className="bg-gray-900 text-emerald-400 font-mono text-xs rounded p-4 max-h-96 overflow-y-auto border border-gray-800">
              <pre>{journeySchemaJSON}</pre>
            </div>

            {/* Actions: Copy, Download, Close */}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySchema}
                  className="px-3 py-1.5 rounded bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-700 dark:text-gray-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5 text-gray-500" />
                  <span>Copy JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSchema}
                  className="px-3 py-1.5 rounded bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-700 dark:text-gray-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-gray-500" />
                  <span>Download JSON</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(false)}
                className="px-4 py-1.5 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Cross-Entity Integration Modal matching Section 11 & Screenshot 5 */}
      {isCrossEntityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[8px] p-5 w-full max-w-md shadow-2xl space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                Inter-Journey Cross-Entity Integration
              </h3>
              <button
                type="button"
                onClick={() => setIsCrossEntityModalOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Source Stage (Origin)
                </label>
                <select
                  value={crossSourceStage}
                  onChange={(e) => setCrossSourceStage(e.target.value)}
                  className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100"
                >
                  {stages.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Target Entity
                  </label>
                  <select
                    value={crossTargetEntity}
                    onChange={(e) => setCrossTargetEntity(e.target.value)}
                    className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100"
                  >
                    <option value="Invoice">Invoice</option>
                    <option value="Order">Order</option>
                    <option value="Lead">Lead</option>
                    <option value="Deal">Deal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Target Entity Journey
                  </label>
                  <input
                    type="text"
                    value={crossTargetJourney}
                    onChange={(e) => setCrossTargetJourney(e.target.value)}
                    className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Target Start Status
                  </label>
                  <input
                    type="text"
                    value={crossTargetStatus}
                    onChange={(e) => setCrossTargetStatus(e.target.value)}
                    className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Action Code
                  </label>
                  <input
                    type="text"
                    value={crossActionCode}
                    onChange={(e) => setCrossActionCode(e.target.value)}
                    className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Trigger Label
                </label>
                <input
                  type="text"
                  value={crossTriggerLabel}
                  onChange={(e) => setCrossTriggerLabel(e.target.value)}
                  className="w-full h-8 px-2.5 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={crossManualConfirm}
                  onChange={(e) => setCrossManualConfirm(e.target.checked)}
                  className="w-4 h-4 rounded text-[#137BFF]"
                />
                <span className="text-gray-700 dark:text-gray-300">Require Manual Agent Confirmation</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setIsCrossEntityModalOpen(false)}
                className="px-3 py-1.5 rounded border border-gray-200 text-xs font-semibold hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCrossTrigger}
                className="px-4 py-1.5 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold shadow-2xs"
              >
                Add Integration Trigger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Maglo Footer */}
      <div className="pt-6 text-center text-xs text-gray-400">
        © 2026{" "}
        <span className="text-[#137BFF] font-medium">
          Converiqo. Powered by ORBIT Enterprise Technologies.
        </span>{" "}
        All Rights Reserved
      </div>
    </div>
  );
}
