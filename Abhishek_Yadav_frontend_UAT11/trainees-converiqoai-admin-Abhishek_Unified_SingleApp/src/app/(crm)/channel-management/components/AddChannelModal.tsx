"use client";

import React, { useState, useEffect, useRef } from "react";
import { Plus, X, Search, ChevronUp, ChevronDown, Check } from "lucide-react";
import { AVAILABLE_SERVICE_BOARDS, ChannelItem } from "../data/channelData";

interface AddChannelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (channel: { channelName: string; serviceBoards: string[] }) => void;
  editItem?: ChannelItem | null;
}

export default function AddChannelModal({
  isOpen,
  onClose,
  onSave,
  editItem,
}: AddChannelModalProps) {
  const [channelName, setChannelName] = useState("");
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(true); // Open by default matching Screenshot 2
  const [boardSearch, setBoardSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (editItem) {
      setChannelName(editItem.channelName);
      setSelectedBoards(editItem.serviceBoards || ["Finance"]);
      setIsDropdownOpen(false);
    } else {
      setChannelName("");
      // Default matching Screenshot 2: Finance is selected and dropdown is expanded
      setSelectedBoards(["Finance"]);
      setIsDropdownOpen(true);
    }
    setBoardSearch("");
    setError(null);
  }, [editItem, isOpen]);

  if (!isOpen) return null;

  const filteredBoards = AVAILABLE_SERVICE_BOARDS.filter((b) =>
    b.name.toLowerCase().includes(boardSearch.toLowerCase().trim())
  );

  const toggleBoard = (name: string) => {
    setSelectedBoards((prev) =>
      prev.includes(name) ? prev.filter((b) => b !== name) : [...prev, name]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelName.trim()) {
      setError("Please enter a channel name");
      return;
    }
    if (selectedBoards.length === 0) {
      setError("Please select at least one service board");
      return;
    }

    onSave({
      channelName: channelName.trim(),
      serviceBoards: selectedBoards,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-2xs animate-in fade-in duration-150 select-none font-sans"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[520px] bg-white dark:bg-[#0E1C33] rounded-[8px] border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header: Pale Blue background matching Screenshot 2 */}
        <div className="px-6 py-3.5 bg-[#EEF5FF] dark:bg-[#13243F] border-b border-[#E0EDFF] dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Blue square plus icon matching Screenshot 2 */}
            <div className="w-6 h-6 rounded-[4px] bg-[#137BFF] text-white flex items-center justify-center shadow-2xs">
              <Plus className="w-4 h-4 stroke-[3]" />
            </div>
            <h2 className="text-[15px] font-bold text-[#071A3B] dark:text-white">
              {editItem ? "Edit Channel" : "Add Channel"}
            </h2>
          </div>

          {/* Blue circular close button matching Screenshot 2 */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-6 h-6 rounded-full bg-[#137BFF] hover:bg-[#0B5FD3] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[3]" />
          </button>
        </div>

        {/* Modal Form Body matching Screenshot 2 */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs">
              {error}
            </div>
          )}

          {/* Field 1: Channel Name */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-gray-700 dark:text-gray-200 text-xs">
              Channel Name
            </label>
            <input
              type="text"
              placeholder="Enter a channel name"
              value={channelName}
              onChange={(e) => {
                setChannelName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full h-10 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0A1526] text-gray-900 dark:text-white placeholder:text-gray-400 text-xs outline-none focus:border-[#137BFF] transition-colors"
            />
          </div>

          {/* Field 2: Select Boards */}
          <div className="space-y-1.5 relative" ref={dropdownRef}>
            <label className="block font-semibold text-gray-700 dark:text-gray-200 text-xs">
              Select Boards
            </label>

            {/* Dropdown trigger box */}
            <div
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className="w-full min-h-[40px] px-3 py-2 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0A1526] flex items-center justify-between cursor-pointer hover:border-gray-400 transition-colors"
            >
              <div className="flex flex-wrap gap-1.5 items-center">
                {selectedBoards.length === 0 ? (
                  <span className="text-gray-400 text-xs">Select boards...</span>
                ) : (
                  <span className="text-xs font-normal text-gray-800 dark:text-gray-200">
                    {selectedBoards.join(", ")}
                  </span>
                )}
              </div>
              <div className="text-gray-500 pl-2 shrink-0">
                {isDropdownOpen ? (
                  <ChevronUp className="w-4 h-4 text-gray-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-600" />
                )}
              </div>
            </div>

            {/* Expanded Dropdown Menu matching Screenshot 2 */}
            {isDropdownOpen && (
              <div className="mt-1 w-full bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg overflow-hidden z-20">
                {/* Search input inside dropdown */}
                <div className="p-2 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={boardSearch}
                    onChange={(e) => setBoardSearch(e.target.value)}
                    className="w-full text-xs bg-transparent outline-none text-gray-800 dark:text-gray-100 placeholder:text-gray-400"
                    autoFocus
                  />
                  {boardSearch && (
                    <button
                      type="button"
                      onClick={() => setBoardSearch("")}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Options List matching Screenshot 2 */}
                <div className="max-h-[220px] overflow-y-auto py-1 divide-y divide-gray-50 dark:divide-gray-800/40">
                  {filteredBoards.length === 0 ? (
                    <div className="p-3 text-center text-xs text-gray-400">
                      No service boards found
                    </div>
                  ) : (
                    filteredBoards.map((board) => {
                      const isSelected = selectedBoards.includes(board.name);
                      return (
                        <div
                          key={board.id}
                          onClick={() => toggleBoard(board.name)}
                          className={`px-3.5 py-2 flex items-center gap-3 cursor-pointer text-xs transition-colors ${
                            isSelected
                              ? "bg-[#E8F1FF] dark:bg-blue-950/60 text-[#137BFF] font-medium"
                              : "hover:bg-gray-50 dark:hover:bg-gray-800/60 text-gray-700 dark:text-gray-300"
                          }`}
                        >
                          {/* Square checkbox matching Screenshot 2 */}
                          <div
                            className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "bg-[#137BFF] border-[#137BFF] text-white"
                                : "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className="truncate">{board.name}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Form Action Buttons */}
          <div className="pt-4 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {editItem ? "Save Changes" : "Save Channel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
