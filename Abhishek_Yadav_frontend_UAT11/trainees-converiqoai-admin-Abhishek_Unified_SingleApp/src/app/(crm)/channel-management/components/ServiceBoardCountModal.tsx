"use client";

import React from "react";
import Link from "next/link";
import { X, Layers, ExternalLink, Users } from "lucide-react";
import { ChannelItem, AVAILABLE_SERVICE_BOARDS } from "../data/channelData";

interface ServiceBoardCountModalProps {
  isOpen: boolean;
  onClose: () => void;
  channel: ChannelItem | null;
}

export default function ServiceBoardCountModal({
  isOpen,
  onClose,
  channel,
}: ServiceBoardCountModalProps) {
  if (!isOpen || !channel) return null;

  const boards = channel.serviceBoards || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in duration-150 select-none font-sans"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[460px] bg-white dark:bg-[#0E1C33] rounded-[8px] border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#EEF5FF] dark:bg-[#13243F] border-b border-[#E0EDFF] dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-[4px] bg-[#137BFF] text-white flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#071A3B] dark:text-white">
                Associated Service Boards
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Channel: <span className="font-semibold text-[#137BFF]">{channel.channelName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 rounded-full bg-[#137BFF] hover:bg-[#0B5FD3] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[3]" />
          </button>
        </div>

        {/* Boards List */}
        <div className="p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between text-gray-500 text-[11px] px-1 font-medium">
            <span>Linked Boards ({boards.length})</span>
            <span>Total Assigned: {channel.serviceBoardCount}</span>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-800 rounded-[4px] max-h-[260px] overflow-y-auto">
            {boards.length === 0 ? (
              <div className="p-4 text-center text-gray-400 text-xs">
                No service boards linked to this channel.
              </div>
            ) : (
              boards.map((boardName, index) => {
                const boardMeta = AVAILABLE_SERVICE_BOARDS.find((b) => b.name === boardName);
                return (
                  <div
                    key={index}
                    className="p-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-white text-xs">
                        {boardName}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        Category: {boardMeta?.category || "General"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300 text-[11px]">
                      <Users className="w-3 h-3 text-[#137BFF]" />
                      <span>{boardMeta?.agents || 2} Agents</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Action */}
          <div className="pt-3 flex items-center justify-between border-t border-gray-100 dark:border-gray-800">
            <Link
              href="/service-board-management"
              className="text-[#137BFF] hover:underline font-semibold text-xs inline-flex items-center gap-1"
            >
              <span>Manage all Service Boards</span>
              <ExternalLink className="w-3 h-3" />
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[4px] bg-[#137BFF] text-white font-semibold text-xs hover:bg-[#0B5FD3] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
