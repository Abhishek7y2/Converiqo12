"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Users,
  ChevronDown,
  Bell,
  Search,
  Check,
  Building2,
  FolderKanban,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "@/providers/ThemeProvider";

export interface MagloHeaderControlsProps {
  onOrganizationChange?: (org: string) => void;
  onTeamsChange?: (teams: string[]) => void;
  className?: string;
}

export const DEFAULT_TEAMS = [
  "National Sales Team",
  "Verification Team",
  "Dispatch Team",
  "OFD Team",
];

export const DEFAULT_ORGANIZATIONS = [
  "Aditya",
  "AI Indian Startup",
  "AI Indian Startup",
  "AllIndianStartup",
  "Beverages",
  "Career Counseling Cell",
];

export default function MagloHeaderControls({
  onOrganizationChange,
  onTeamsChange,
  className = "",
}: MagloHeaderControlsProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  // 1. Status Dropdown
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);

  // 2. Team Multi-Select Dropdown (Screenshot 5)
  const [selectedTeams, setSelectedTeams] = useState<string[]>(["National Sales Team"]);
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [teamSearch, setTeamSearch] = useState("");

  // 3. Notification Dropdown
  const [showNotifications, setShowNotifications] = useState(false);

  // 4. Organization Searchable Dropdown (Screenshot 4)
  const [selectedOrg, setSelectedOrg] = useState("Career Counseling Cell");
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [orgSearch, setOrgSearch] = useState("");

  const headerRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setShowStatusDropdown(false);
        setShowTeamDropdown(false);
        setShowNotifications(false);
        setShowOrgDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleTeam = (team: string) => {
    let next: string[];
    if (selectedTeams.includes(team)) {
      next = selectedTeams.filter((t) => t !== team);
      if (next.length === 0) next = [team]; // keep at least one
    } else {
      next = [...selectedTeams, team];
    }
    setSelectedTeams(next);
    onTeamsChange?.(next);
  };

  const handleSelectOrg = (org: string) => {
    setSelectedOrg(org);
    setShowOrgDropdown(false);
    onOrganizationChange?.(org);
  };

  const filteredTeams = DEFAULT_TEAMS.filter((t) =>
    t.toLowerCase().includes(teamSearch.toLowerCase().trim())
  );

  const filteredOrgs = DEFAULT_ORGANIZATIONS.filter((o) =>
    o.toLowerCase().includes(orgSearch.toLowerCase().trim())
  );

  return (
    <div
      ref={headerRef}
      className={`flex items-center justify-end gap-3 select-none ${className}`}
    >
      {/* 1. Status Pill: 🟢 Active ⌵ */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowStatusDropdown((p) => !p);
            setShowTeamDropdown(false);
            setShowNotifications(false);
            setShowOrgDropdown(false);
          }}
          className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium text-xs shadow-2xs"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              activeStatus === "Active"
                ? "bg-emerald-500"
                : activeStatus === "Away"
                ? "bg-amber-500"
                : "bg-red-500"
            }`}
          />
          <span>{activeStatus}</span>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
        </button>
        {showStatusDropdown && (
          <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-50 text-xs">
            {(["Active", "Away", "In Call", "Offline"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setActiveStatus(st);
                  setShowStatusDropdown(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center gap-2"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    st === "Active"
                      ? "bg-emerald-500"
                      : st === "Away"
                      ? "bg-amber-500"
                      : "bg-red-500"
                  }`}
                />
                <span>{st}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Team Multi-Select Pill: 👤 Enterprise Inbound ⌵ (Screenshot 5) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowTeamDropdown((p) => !p);
            setShowStatusDropdown(false);
            setShowNotifications(false);
            setShowOrgDropdown(false);
          }}
          className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium text-xs shadow-2xs"
        >
          <Users className="w-3.5 h-3.5 text-[#137BFF]" />
          <span>
            {selectedTeams.length === 1
              ? selectedTeams[0]
              : `${selectedTeams.length} Teams`}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
        </button>

        {showTeamDropdown && (
          <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] shadow-xl py-2 z-50 animate-in fade-in">
            {/* Search Input matching Screenshot 5 */}
            <div className="px-2 pb-2 border-b border-gray-100 dark:border-gray-800">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 pointer-events-none" />
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full h-7 pl-7 pr-2 text-xs border border-gray-200 dark:border-gray-700 rounded-[3px] bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
                />
              </div>
            </div>

            {/* Checkboxes List matching Screenshot 5 */}
            <div className="pt-1.5 max-h-48 overflow-y-auto space-y-0.5">
              {filteredTeams.map((team) => {
                const isChecked = selectedTeams.includes(team);
                return (
                  <label
                    key={team}
                    className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs text-gray-800 dark:text-gray-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleTeam(team)}
                      className="w-3.5 h-3.5 rounded border-gray-300 text-[#137BFF] focus:ring-[#137BFF]"
                    />
                    <span className="truncate">{team}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. Notification Bell with Badge */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowNotifications((p) => !p);
            setShowStatusDropdown(false);
            setShowTeamDropdown(false);
            setShowOrgDropdown(false);
          }}
          aria-label="Notifications"
          className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100 transition-colors shadow-2xs"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
            1
          </span>
        </button>

        {showNotifications && (
          <div className="absolute right-0 mt-1 w-64 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] shadow-xl p-3 z-50 text-xs animate-in fade-in">
            <div className="font-bold text-gray-900 dark:text-gray-100 pb-1.5 border-b border-gray-100 dark:border-gray-800">
              Notifications (1)
            </div>
            <div className="py-2 text-[11px] text-gray-600 dark:text-gray-300">
              <span className="font-semibold text-[#137BFF]">New Follow-up:</span>{" "}
              Scheduled call with Harshita Agarwal regarding enterprise renewal.
            </div>
          </div>
        )}
      </div>

      {/* 4. Theme Mode Toggle Button (Light / Dark) */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle Dark / Light Mode"
        className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-amber-400 hover:bg-gray-100 dark:hover:bg-[#1C355E] transition-all shadow-2xs cursor-pointer active:scale-95"
        title={resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        {resolvedTheme === "dark" ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-gray-600" />
        )}
      </button>

      {/* 5. Organization / Workspace Pill: 📁 Career Counse... ⌵ (Screenshot 4) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowOrgDropdown((p) => !p);
            setShowStatusDropdown(false);
            setShowTeamDropdown(false);
            setShowNotifications(false);
          }}
          className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium text-xs shadow-2xs max-w-[180px]"
        >
          <FolderKanban className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
          <span className="truncate">
            {selectedOrg.length > 14
              ? `${selectedOrg.substring(0, 14)}...`
              : selectedOrg}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        </button>

        {showOrgDropdown && (
          <div className="absolute right-0 mt-1 w-56 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] shadow-xl py-2 z-50 animate-in fade-in">
            {/* Search Input matching Screenshot 4 */}
            <div className="px-2 pb-2 border-b border-gray-100 dark:border-gray-800">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 pointer-events-none" />
                <input
                  type="text"
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full h-7 pl-7 pr-2 text-xs border border-gray-200 dark:border-gray-700 rounded-[3px] bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-[#137BFF]"
                />
              </div>
            </div>

            {/* Organizations List matching Screenshot 4 */}
            <div className="pt-1.5 max-h-52 overflow-y-auto space-y-0.5">
              {filteredOrgs.map((org, index) => {
                const isSelected = selectedOrg === org;
                return (
                  <button
                    key={`${org}-${index}`}
                    type="button"
                    onClick={() => handleSelectOrg(org)}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between text-gray-800 dark:text-gray-200"
                  >
                    <span className="truncate">{org}</span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#137BFF] shrink-0 ml-1.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
