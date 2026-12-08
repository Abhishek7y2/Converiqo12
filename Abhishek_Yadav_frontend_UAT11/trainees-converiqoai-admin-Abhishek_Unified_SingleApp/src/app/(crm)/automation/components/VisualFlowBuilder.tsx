"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  X,
  Plus,
  Save,
  CheckCircle2,
  ChevronDown,
  Lock,
  Unlock,
  ChevronLeft,
} from "lucide-react";
import { AutomationFlow, FlowNode, FlowConnection } from "../data/automationData";

interface VisualFlowBuilderProps {
  flowId?: string;
  flowName?: string;
  onBack?: () => void;
  onSave?: (updatedFlow: Partial<AutomationFlow>) => void;
}

export default function VisualFlowBuilder({
  flowId = "157",
  flowName = "interested lead",
  onBack,
  onSave,
}: VisualFlowBuilderProps) {
  const [zoom, setZoom] = useState(1);
  const [isLocked, setIsLocked] = useState(false);
  const [showNodeActions, setShowNodeActions] = useState(true);
  const [isSaved, setIsSaved] = useState(false);

  // Timing Node State
  const [timingMode, setTimingMode] = useState<"After Delay" | "Before Time" | "Immediately">("Immediately");
  const [delayAmount, setDelayAmount] = useState(15);
  const [delayUnit, setDelayUnit] = useState<"minutes" | "hours" | "days">("minutes");

  // Email Node State
  const [selectedTemplate, setSelectedTemplate] = useState("intrested Lead template 1");
  const [isInternal, setIsInternal] = useState(true);
  const [emailRoles, setEmailRoles] = useState("{agent, admin, manager}");

  // Action Select Node State
  const [selectedActionType, setSelectedActionType] = useState<"Whatsapp" | "Email">("Whatsapp");

  // Draggable Node Positions matching Screenshot 1
  const [nodes, setNodes] = useState<{ [key: string]: { x: number; y: number; title: string } }>({
    trigger: { x: 420, y: 150, title: flowName },
    timing: { x: 535, y: 175, title: "Time Condition" },
    actionSelect: { x: 650, y: 310, title: "Actions" },
    email: { x: 840, y: 145, title: "Email" },
  });

  // Dragging interaction state
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleMouseDown = (nodeKey: string, e: React.MouseEvent) => {
    if (isLocked) return;
    setDraggingNode(nodeKey);
    dragOffsetRef.current = {
      x: e.clientX - nodes[nodeKey].x,
      y: e.clientY - nodes[nodeKey].y,
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingNode) return;
      const newX = Math.max(20, Math.min(2200, e.clientX - dragOffsetRef.current.x));
      const newY = Math.max(20, Math.min(1400, e.clientY - dragOffsetRef.current.y));
      setNodes((prev) => ({
        ...prev,
        [draggingNode]: {
          ...prev[draggingNode],
          x: newX,
          y: newY,
        },
      }));
    };

    const handleMouseUp = () => {
      setDraggingNode(null);
    };

    if (draggingNode) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingNode]);

  const handleSave = () => {
    setIsSaved(true);
    if (onSave) {
      onSave({
        id: flowId,
        name: flowName,
        status: "Active",
      });
    }
    setTimeout(() => setIsSaved(false), 2500);
  };

  const handleAddTimeNode = () => {
    setNodes((prev) => ({
      ...prev,
      timing: {
        x: (prev.trigger?.x || 420) + 120,
        y: (prev.trigger?.y || 150) + 30,
        title: "Time Condition",
      },
    }));
  };

  const handleAddActionNode = () => {
    setNodes((prev) => ({
      ...prev,
      actionSelect: {
        x: (prev.timing?.x || 540) + 110,
        y: (prev.timing?.y || 175) + 130,
        title: "Actions",
      },
    }));
  };

  // Node Anchor Points for dynamic curved SVG spline wires
  // Trigger -> Timing
  const triggerAnchor = {
    x: (nodes.trigger?.x || 420) + 95,
    y: (nodes.trigger?.y || 150) + 26,
  };
  const timingLeftAnchor = {
    x: nodes.timing?.x || 535,
    y: (nodes.timing?.y || 175) + 32,
  };
  const timingRightAnchor = {
    x: (nodes.timing?.x || 535) + 235,
    y: (nodes.timing?.y || 175) + 32,
  };

  // Timing -> ActionSelect
  const actionSelectLeftAnchor = {
    x: nodes.actionSelect?.x || 650,
    y: (nodes.actionSelect?.y || 310) + 25,
  };
  const actionSelectRightAnchor = {
    x: (nodes.actionSelect?.x || 650) + 160,
    y: (nodes.actionSelect?.y || 310) + 25,
  };

  // ActionSelect -> Email & Timing -> Email
  const emailLeftAnchor = {
    x: nodes.email?.x || 840,
    y: (nodes.email?.y || 145) + 40,
  };

  return (
    <div className="relative w-full h-[calc(100vh-80px)] bg-white overflow-hidden select-none flex flex-col font-sans">
      {/* Top Bar with Node Actions & Save Flow */}
      <div className="h-14 border-b border-gray-200 bg-white px-5 flex items-center justify-between z-30 shadow-2xs">
        <div className="flex items-center gap-3">
          {onBack ? (
            <button
              onClick={onBack}
              className="flex items-center gap-1 text-[13px] text-[#137BFF] font-medium hover:underline mr-2"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <Link
              href="/automations"
              className="flex items-center gap-1 text-[13px] text-[#137BFF] font-medium hover:underline mr-2"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setShowNodeActions(!showNodeActions)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-md text-[13px] font-medium text-gray-800 hover:bg-gray-50 shadow-2xs transition"
          >
            <X className="w-3.5 h-3.5 text-gray-600" />
            <span>Node Actions</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {isSaved && (
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Flow Saved!</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-md text-[13px] font-semibold shadow-sm transition"
          >
            <span>Save Flow</span>
          </button>
        </div>
      </div>

      {/* Floating "Node Actions" Palette (Top-Left) */}
      {showNodeActions && (
        <div className="absolute top-18 left-6 z-40 w-56 bg-white border border-[#CBD5E1] rounded-lg shadow-lg overflow-hidden animate-in fade-in duration-150">
          <div className="bg-[#EBF3FE] py-2 px-3 text-center border-b border-blue-100">
            <span className="text-[13px] font-semibold text-[#137BFF]">
              {flowName}
            </span>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="flex items-center justify-between px-3 py-2 bg-[#F8FAFC] border border-gray-200 rounded-md">
              <span className="text-[13px] font-medium text-gray-700">Time</span>
              <button
                type="button"
                onClick={handleAddTimeNode}
                className="w-7 h-7 bg-white border border-gray-300 rounded flex items-center justify-center text-gray-700 hover:bg-gray-100 shadow-2xs transition"
                title="Add Time Condition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-3 py-2 bg-[#F8FAFC] border border-gray-200 rounded-md">
              <span className="text-[13px] font-medium text-gray-700">Actions</span>
              <button
                type="button"
                onClick={handleAddActionNode}
                className="w-7 h-7 bg-white border border-gray-300 rounded flex items-center justify-center text-gray-700 hover:bg-gray-100 shadow-2xs transition"
                title="Add Action"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zoom and Lock Toolbar (Left Side) */}
      <div className="absolute top-64 left-6 z-40 flex flex-col bg-white border border-gray-300 rounded-md shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.4, z + 0.1))}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-700 font-bold border-b border-gray-200 text-sm"
          title="Zoom In"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.7, z - 0.1))}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-700 font-bold border-b border-gray-200 text-sm"
          title="Zoom Out"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => setIsLocked(!isLocked)}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600"
          title={isLocked ? "Unlock Canvas" : "Lock Canvas"}
        >
          {isLocked ? <Lock className="w-3.5 h-3.5 text-blue-600" /> : <Unlock className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Minimap (Bottom-Right) */}
      <div className="absolute bottom-6 right-6 z-40 w-44 h-28 bg-white border border-gray-300 rounded-lg shadow-md p-2 flex flex-col justify-between">
        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          Navigator
        </div>
        <div className="w-full h-18 bg-gray-50 rounded border border-gray-200 relative overflow-hidden">
          {/* Mini node representations */}
          <div
            className="absolute w-5 h-2 bg-[#137BFF] rounded-xs"
            style={{
              left: `${(nodes.trigger?.x || 420) / 18}px`,
              top: `${(nodes.trigger?.y || 150) / 18}px`,
            }}
          />
          <div
            className="absolute w-8 h-3 bg-gray-400 rounded-xs"
            style={{
              left: `${(nodes.timing?.x || 535) / 18}px`,
              top: `${(nodes.timing?.y || 175) / 18}px`,
            }}
          />
          <div
            className="absolute w-6 h-3 bg-blue-300 rounded-xs"
            style={{
              left: `${(nodes.actionSelect?.x || 650) / 18}px`,
              top: `${(nodes.actionSelect?.y || 310) / 18}px`,
            }}
          />
          <div
            className="absolute w-10 h-6 bg-red-200 rounded-xs"
            style={{
              left: `${(nodes.email?.x || 840) / 18}px`,
              top: `${(nodes.email?.y || 145) / 18}px`,
            }}
          />
        </div>
      </div>

      {/* Main Canvas with Light Grid Background */}
      <div
        className="flex-1 w-full relative overflow-auto cursor-default"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(226, 232, 240, 0.7) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(226, 232, 240, 0.7) 1px, transparent 1px)
          `,
          backgroundSize: "20px 20px",
          backgroundColor: "#FFFFFF",
          transform: `scale(${zoom})`,
          transformOrigin: "top left",
        }}
      >
        {/* Curved Blue Connection Wires (SVG Bezier Splines) */}
        <svg className="absolute inset-0 w-[2400px] h-[1400px] pointer-events-none z-10">
          {/* Wire 1: Trigger -> Timing */}
          {nodes.trigger && nodes.timing && (
            <path
              d={`M ${triggerAnchor.x} ${triggerAnchor.y} C ${triggerAnchor.x + 30} ${triggerAnchor.y}, ${timingLeftAnchor.x - 30} ${timingLeftAnchor.y}, ${timingLeftAnchor.x} ${timingLeftAnchor.y}`}
              fill="none"
              stroke="#137BFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}

          {/* Wire 2: Timing -> ActionSelect */}
          {nodes.timing && nodes.actionSelect && (
            <path
              d={`M ${timingRightAnchor.x} ${timingRightAnchor.y} C ${timingRightAnchor.x + 40} ${timingRightAnchor.y}, ${actionSelectLeftAnchor.x - 40} ${actionSelectLeftAnchor.y}, ${actionSelectLeftAnchor.x} ${actionSelectLeftAnchor.y}`}
              fill="none"
              stroke="#137BFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}

          {/* Wire 3: ActionSelect -> Email */}
          {nodes.actionSelect && nodes.email && (
            <path
              d={`M ${actionSelectRightAnchor.x} ${actionSelectRightAnchor.y} C ${actionSelectRightAnchor.x + 50} ${actionSelectRightAnchor.y}, ${emailLeftAnchor.x - 50} ${emailLeftAnchor.y}, ${emailLeftAnchor.x} ${emailLeftAnchor.y}`}
              fill="none"
              stroke="#137BFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}

          {/* Wire 4: Timing -> Email Direct */}
          {nodes.timing && nodes.email && (
            <path
              d={`M ${timingRightAnchor.x} ${timingRightAnchor.y} C ${timingRightAnchor.x + 40} ${timingRightAnchor.y}, ${emailLeftAnchor.x - 40} ${emailLeftAnchor.y - 20}, ${emailLeftAnchor.x} ${emailLeftAnchor.y - 15}`}
              fill="none"
              stroke="#137BFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* 1. TRIGGER NODE (Solid Blue Rounded Card) */}
        {nodes.trigger && (
          <div
            onMouseDown={(e) => handleMouseDown("trigger", e)}
            className="absolute z-20 bg-[#137BFF] text-white px-4 py-2 rounded-md shadow-md flex items-center justify-between gap-3 cursor-move hover:shadow-lg transition-shadow"
            style={{ left: `${nodes.trigger.x}px`, top: `${nodes.trigger.y}px` }}
          >
            <span className="text-[13px] font-semibold tracking-wide">
              {nodes.trigger.title}
            </span>
            <div className="w-3 h-3 rounded-full bg-white border-2 border-[#137BFF] shrink-0" />
          </div>
        )}

        {/* 2. TIMING CONDITION NODE (White Card with 3 Segments) */}
        {nodes.timing && (
          <div
            onMouseDown={(e) => handleMouseDown("timing", e)}
            className="absolute z-20 w-[245px] bg-white border border-gray-300 rounded-lg shadow-sm p-3 space-y-2.5 cursor-move"
            style={{ left: `${nodes.timing.x}px`, top: `${nodes.timing.y}px` }}
          >
            <div className="flex items-center justify-between pb-1 border-b border-gray-100">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                Execution Time
              </span>
              <button
                type="button"
                onClick={() =>
                  setNodes((prev) => {
                    const copy = { ...prev };
                    delete copy.timing;
                    return copy;
                  })
                }
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3 Tabs: After Delay | Before Time | Immediately */}
            <div className="flex items-center border border-gray-200 rounded-md overflow-hidden text-[11px] font-medium bg-gray-50">
              {(["After Delay", "Before Time", "Immediately"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTimingMode(mode)}
                  className={`flex-1 py-1.5 px-2 text-center transition-all ${
                    timingMode === mode
                      ? "bg-[#137BFF] text-white font-semibold shadow-2xs"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Config inputs if After Delay */}
            {timingMode === "After Delay" && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  value={delayAmount}
                  onChange={(e) => setDelayAmount(Number(e.target.value))}
                  className="w-16 px-2 py-1 text-xs border border-gray-200 rounded outline-none"
                />
                <select
                  value={delayUnit}
                  onChange={(e) => setDelayUnit(e.target.value as any)}
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
            )}
          </div>
        )}

        {/* 3. ACTIONS SELECTION NODE (Whatsapp / Email) */}
        {nodes.actionSelect && (
          <div
            onMouseDown={(e) => handleMouseDown("actionSelect", e)}
            className="absolute z-20 w-[170px] bg-white border border-[#CBD5E1] rounded-lg shadow-sm overflow-hidden cursor-move"
            style={{ left: `${nodes.actionSelect.x}px`, top: `${nodes.actionSelect.y}px` }}
          >
            <div className="bg-[#EBF3FE] px-3 py-2 flex items-center justify-between border-b border-blue-100">
              <span className="text-[12px] font-semibold text-gray-800">
                Whatsapp
              </span>
              <button
                type="button"
                onClick={() =>
                  setNodes((prev) => {
                    const copy = { ...prev };
                    delete copy.actionSelect;
                    return copy;
                  })
                }
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-2.5">
              <button
                type="button"
                onClick={() => setSelectedActionType("Email")}
                className="w-full text-left text-[12px] font-medium text-gray-600 hover:text-[#137BFF] py-1 px-1.5 rounded hover:bg-gray-50"
              >
                Email
              </button>
            </div>
          </div>
        )}

        {/* 4. EMAIL NODE (with M logo, Select Template, Internal toggle, Roles, and Preview) */}
        {nodes.email && (
          <div
            onMouseDown={(e) => handleMouseDown("email", e)}
            className="absolute z-20 w-[310px] bg-white border border-gray-300 rounded-lg shadow-md p-4 space-y-3.5 cursor-move"
            style={{ left: `${nodes.email.x}px`, top: `${nodes.email.y}px` }}
          >
            {/* Header: Red M + Email */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-red-50 text-red-600 font-extrabold text-xs flex items-center justify-center border border-red-200">
                  M
                </span>
                <span className="font-bold text-[14px] text-gray-900">
                  Email
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setNodes((prev) => {
                    const copy = { ...prev };
                    delete copy.email;
                    return copy;
                  })
                }
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Select Template dropdown */}
            <div>
              <label className="block text-[11px] font-medium text-gray-600 mb-1">
                Select Template
              </label>
              <div className="relative">
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[12px] border border-gray-200 rounded bg-[#F8FAFC] text-gray-800 outline-none focus:border-[#137BFF] appearance-none cursor-pointer"
                >
                  <option value="intrested Lead template 1">
                    intrested Lead template 1
                  </option>
                  <option value="Thankyou For Applying">
                    Thankyou For Applying
                  </option>
                  <option value="Welcome to ORBIT">Welcome to ORBIT</option>
                  <option value="Sample ABCD">Sample ABCD</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Internal Toggle */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[12px] font-medium text-gray-700">Internal</span>
              <button
                type="button"
                onClick={() => setIsInternal(!isInternal)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isInternal ? "bg-[#137BFF]" : "bg-gray-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    isInternal ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Recipients text */}
            <div>
              <input
                type="text"
                value={emailRoles}
                onChange={(e) => setEmailRoles(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[12px] border border-gray-200 rounded bg-white text-gray-700 outline-none focus:border-[#137BFF]"
              />
            </div>

            {/* Visual Email Preview Skeleton (matching Screenshot 1) */}
            <div className="bg-[#F8FAFC] border border-gray-200 rounded p-3 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-14 h-3.5 bg-gray-200 rounded" />
                <div className="w-10 h-3.5 bg-gray-200 rounded" />
              </div>
              <div className="w-24 h-2.5 bg-gray-200 rounded" />
              <div className="w-16 h-2.5 bg-gray-200 rounded" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
