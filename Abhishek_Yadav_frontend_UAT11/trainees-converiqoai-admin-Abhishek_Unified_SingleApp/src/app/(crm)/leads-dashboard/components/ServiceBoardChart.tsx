"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { apiClient } from "@/services/api/api-client";

export interface ServiceBoardData {
  id: number;
  name: string;
  users: number;
  color: string;
}

export const INITIAL_SERVICE_BOARDS: ServiceBoardData[] = [];

const BOARD_COLORS = ["#B48BB6", "#7785C8", "#6BB8B8", "#A9C5AB", "#F59E0B", "#EC4899"];

export default function ServiceBoardChart() {
  const [dataGroupIndex, setDataGroupIndex] = useState(0);
  const [hoveredBoard, setHoveredBoard] = useState<ServiceBoardData | null>(null);
  const [boards, setBoards] = useState<ServiceBoardData[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadBoards = async () => {
      try {
        const [agentsRes, leadsRes] = await Promise.allSettled([
          apiClient.get("/api/v1/voice/agents"),
          apiClient.get("/api/v1/leads", { params: { limit: 100 } }),
        ]);

        if (!mounted) return;
        const counts = new Map<string, number>();

        if (leadsRes.status === "fulfilled") {
          const raw = leadsRes.value.data;
          const items = Array.isArray(raw)
            ? raw
            : Array.isArray(raw?.items)
            ? raw.items
            : Array.isArray(raw?.data)
            ? raw.data
            : [];
          items.forEach((l: any) => {
            const label =
              String(l.source || l.serviceBoard || l.pipeline || "Direct").trim() || "Direct";
            counts.set(label, (counts.get(label) || 0) + 1);
          });
        }

        if (agentsRes.status === "fulfilled") {
          const rawA = agentsRes.value.data;
          const agents = Array.isArray(rawA?.data)
            ? rawA.data
            : Array.isArray(rawA)
            ? rawA
            : [];
          agents.forEach((a: any) => {
            const label = String(a.name || "Voice Agent").trim();
            if (!counts.has(label)) {
              counts.set(label, Number(a.callsCount || a.activeCalls || 1));
            }
          });
        }

        const list: ServiceBoardData[] = Array.from(counts.entries()).map(([name, users], idx) => ({
          id: idx + 1,
          name,
          users,
          color: BOARD_COLORS[idx % BOARD_COLORS.length],
        }));
        setBoards(list);
      } catch {
        // Keep empty state on error
      }
    };
    void loadBoards();
    return () => {
      mounted = false;
    };
  }, []);

  const pageSize = 4;
  const maxPage = Math.max(0, Math.ceil(boards.length / pageSize) - 1);
  const safePage = Math.min(dataGroupIndex, maxPage);
  const visibleBoards = boards.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const maxY = Math.max(5, ...visibleBoards.map((b) => b.users));
  const yTicks = [maxY, Math.round(maxY * 0.66), Math.round(maxY * 0.33), 0];

  return (
    <div className="w-full bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-4 shadow-2xs flex flex-col justify-between h-full min-h-[320px]">
      {/* Title matching Screenshot 1 */}
      <div>
        <h3 className="text-xs font-bold text-gray-800 dark:text-gray-100">
          Number of Users per Service Board
        </h3>
      </div>

      {/* Bar Chart Area */}
      <div className="relative my-auto pt-4 pb-2 select-none">
        {/* Hover Tooltip */}
        {hoveredBoard && (
          <div className="absolute top-2 right-4 bg-gray-900 text-white text-[11px] rounded px-2.5 py-1 z-20 shadow-md">
            <span className="font-semibold">{hoveredBoard.name}</span>: {hoveredBoard.users} Users
          </div>
        )}

        <div className="flex items-stretch h-44">
          {/* Y-Axis Label & Ticks */}
          <div className="flex flex-col justify-between items-end pr-2 text-[10px] text-gray-500 w-10 shrink-0">
            {yTicks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>

          {/* Chart Canvas with Dashed Lines & Bars */}
          <div className="relative flex-1 border-b border-l border-gray-300 dark:border-gray-700">
            {/* Dashed Horizontal Grid Lines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
              <div className="border-b border-dashed border-gray-200 dark:border-gray-800 w-full" />
              <div className="border-b border-dashed border-gray-200 dark:border-gray-800 w-full" />
              <div className="border-b border-dashed border-gray-200 dark:border-gray-800 w-full" />
              <div className="w-full" />
            </div>

            {/* Vertical Bars */}
            <div className="absolute inset-0 flex items-end justify-around px-4">
              {visibleBoards.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                  No service board data yet
                </div>
              ) : (
                visibleBoards.map((sb) => {
                  const heightPercent = Math.min((sb.users / maxY) * 100, 100);
                  return (
                    <div
                      key={sb.id}
                      onMouseEnter={() => setHoveredBoard(sb)}
                      onMouseLeave={() => setHoveredBoard(null)}
                      className="flex flex-col items-center group cursor-pointer w-10 sm:w-12 h-full justify-end"
                    >
                      <div
                        style={{
                          height: `${heightPercent}%`,
                          backgroundColor: sb.color,
                        }}
                        className="w-full rounded-t-[2px] transition-all duration-300 group-hover:brightness-110 shadow-2xs"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* X-Axis Numbers & Label */}
        <div className="pl-10 pt-1">
          <div className="flex items-center justify-around px-4 text-[11px] text-gray-600 dark:text-gray-400 font-medium">
            {visibleBoards.map((sb) => (
              <span key={sb.id} className="w-10 sm:w-12 text-center truncate" title={sb.name}>
                {sb.id}
              </span>
            ))}
          </div>
          <div className="text-center text-[10px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
            No. of Service Boards
          </div>
        </div>
      </div>

      {/* Bottom Navigation matching Screenshot 1 */}
      <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
        <button
          type="button"
          onClick={() => setDataGroupIndex((p) => Math.max(0, p - 1))}
          className="w-6 h-6 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setDataGroupIndex((p) => p + 1)}
          className="w-6 h-6 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
