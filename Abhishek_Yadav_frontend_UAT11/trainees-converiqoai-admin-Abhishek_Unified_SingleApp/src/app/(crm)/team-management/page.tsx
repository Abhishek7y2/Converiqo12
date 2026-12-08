"use client";

import React, { useEffect, useState, useMemo } from "react";
import { apiClient } from "@/services/api/api-client";
import Link from "next/link";
import {
  Users,
  Search,
  Plus,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreVertical,
  X,
  Trash2,
  ShieldCheck,
  Check,
} from "lucide-react";

export interface TeamItem {
  id: string;
  name: string;
  description: string;
  serviceBoardsCount: number;
  serviceBoardsList: string[];
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

const INITIAL_TEAMS: TeamItem[] = [
  {
    id: "6",
    name: "National Sales Team",
    description: "Core enterprise cross-functional outbound operations team...",
    serviceBoardsCount: 6,
    serviceBoardsList: [
      "Career Counseling Cell (Charles Hamilton)",
      "Digital Marketing 1 (Charles Hamilton)",
      "Finance1 (Charles Hamilton)",
      "Edutech Board (Charles Hamilton)",
      "Courses-UG (Charles Hamilton)",
      "Healthcare 1 (Charles Hamilton)",
    ],
    createdAt: "07/09/2026 , 01:28 AM",
    updatedAt: "14/09/2026 , 11:58 AM",
    isActive: true,
  },
  {
    id: "7",
    name: "Verification Team",
    description: "verification Team",
    serviceBoardsCount: 8,
    serviceBoardsList: [
      "Verification Hub Alpha (Abhishek Gupta)",
      "KYC Operations (Abhishek Gupta)",
      "Compliance Review (Abhishek Gupta)",
    ],
    createdAt: "07/09/2026 , 01:30 AM",
    updatedAt: "07/09/2026 , 01:30 AM",
    isActive: true,
  },
  {
    id: "8",
    name: "Dispatch Team",
    description: "Dispatch Team",
    serviceBoardsCount: 2,
    serviceBoardsList: [
      "Logistics Warehouse Hub (Dheeraj Chauhan)",
      "Same-Day Courier (Dheeraj Chauhan)",
    ],
    createdAt: "07/09/2026 , 01:31 AM",
    updatedAt: "07/09/2026 , 01:31 AM",
    isActive: true,
  },
  {
    id: "9",
    name: "OFD Team",
    description: "Ofd Team",
    serviceBoardsCount: 1,
    serviceBoardsList: ["Field Operations (Aastha Goyal)"],
    createdAt: "07/09/2026 , 01:32 AM",
    updatedAt: "07/09/2026 , 01:32 AM",
    isActive: true,
  },
];

const PRESET_SERVICE_BOARDS = [
  "AI Indian Startup",
  "Aditya",
  "AI Indian Startup 2",
  "AIIndianStartup",
  "Beverages",
  "cloud service",
  "Career Counseling Cell",
  "Digital Marketing 1",
  "Finance1",
  "Edutech Board",
];

export default function TeamManagementPage() {
  const [teams, setTeams] = useState<TeamItem[]>([]);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/teams")
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setTeams(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [isSelectBoardModalOpen, setIsSelectBoardModalOpen] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<TeamItem | null>(null);

  // Create Form State
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamDescription, setNewTeamDescription] = useState("");

  // Select Board Modal State
  const [boardSearchQuery, setBoardSearchQuery] = useState("");
  const [selectedBoards, setSelectedBoards] = useState<string[]>([
    "AI Indian Startup",
  ]);

  const activeCount = useMemo(() => teams.filter((t) => t.isActive).length, [teams]);
  const inactiveCount = useMemo(() => teams.filter((t) => !t.isActive).length, [teams]);

  const toggleTeamStatus = (id: string) => {
    setTeams((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isActive: !t.isActive } : t))
    );
  };

  const handleOpenAccessModal = (team: TeamItem) => {
    setSelectedTeam(team);
    setIsAccessModalOpen(true);
  };

  const handleOpenSelectBoardModal = (team: TeamItem) => {
    setSelectedTeam(team);
    setIsSelectBoardModalOpen(true);
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;

    const newTeam: TeamItem = {
      id: String(Date.now()),
      name: newTeamName.trim(),
      description: newTeamDescription.trim() || newTeamName.trim(),
      serviceBoardsCount: 0,
      serviceBoardsList: [],
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }) + " , 12:00 PM",
      updatedAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }) + " , 12:00 PM",
      isActive: true,
    };

    setTeams((prev) => [newTeam, ...prev]);
    setNewTeamName("");
    setNewTeamDescription("");
    setIsCreateModalOpen(false);
  };

  const removeBoardFromTeam = (boardName: string) => {
    if (!selectedTeam) return;
    const updatedList = selectedTeam.serviceBoardsList.filter(
      (b) => b !== boardName
    );
    setSelectedTeam({
      ...selectedTeam,
      serviceBoardsList: updatedList,
      serviceBoardsCount: updatedList.length,
    });
    setTeams((prev) =>
      prev.map((t) =>
        t.id === selectedTeam.id
          ? {
              ...t,
              serviceBoardsList: updatedList,
              serviceBoardsCount: updatedList.length,
            }
          : t
      )
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top Header Controls */}
      <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 bg-white">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">
            Team Management
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center gap-1.5 text-gray-700 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              {activeCount} Active
            </span>
            <span className="flex items-center gap-1.5 text-gray-700 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
              {inactiveCount} Inactive
            </span>
          </div>

          <button className="flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white hover:bg-gray-50 transition shadow-sm">
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
            <span>View</span>
          </button>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-[#137BFF] hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition shadow-sm"
          >
            <span>Create New</span>
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="p-6 flex-1">
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50/60">
                  <th className="py-3.5 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none hover:text-gray-900">
                      <span>TEAM NAME</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none hover:text-gray-900">
                      <span>DESCRIPTION</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none hover:text-gray-900">
                      <span>SERVICE BOARDS</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none hover:text-gray-900">
                      <span>CREATED AT</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none hover:text-gray-900">
                      <span>UPDATED AT</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-center">STATUS</th>
                  <th className="py-3.5 px-4 text-center">ACTIONS</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 text-sm text-gray-800">
                {teams.map((team) => (
                  <tr
                    key={team.id}
                    className="hover:bg-blue-50/20 transition-colors"
                  >
                    <td className="py-4 px-4 font-medium">
                      <Link
                        href={`/team-management/${team.id}`}
                        className="text-[#137BFF] hover:underline"
                      >
                        {team.name}
                      </Link>
                    </td>
                    <td className="py-4 px-4 text-gray-600 max-w-xs truncate">
                      {team.description}
                    </td>
                    <td className="py-4 px-4">
                      <button
                        onClick={() => handleOpenAccessModal(team)}
                        className="text-[#137BFF] hover:underline font-medium"
                      >
                        {team.serviceBoardsCount}
                      </button>
                    </td>
                    <td className="py-4 px-4 text-gray-600 text-xs">
                      {team.createdAt}
                    </td>
                    <td className="py-4 px-4 text-gray-600 text-xs">
                      {team.updatedAt}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleTeamStatus(team.id)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                            team.isActive ? "bg-[#137BFF]" : "bg-gray-200"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out mt-0.5 ${
                              team.isActive ? "translate-x-4" : "translate-x-0.5"
                            }`}
                          />
                        </button>
                        <span
                          className={`text-xs font-medium ${
                            team.isActive ? "text-emerald-600" : "text-gray-400"
                          }`}
                        >
                          {team.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenSelectBoardModal(team)}
                          className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-gray-800 transition"
                          title="Manage Service Boards"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Pagination Footer */}
          <div className="p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-600">
            <div>Count: {teams.length}</div>

            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="border border-gray-200 rounded px-2 py-1 bg-white text-gray-700 outline-none"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <span>Page {currentPage} of 1</span>

              <div className="flex items-center gap-1 text-gray-400">
                <button
                  disabled
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  disabled
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  disabled
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Watermark Footer */}
        <div className="mt-8 text-center text-xs text-gray-400">
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>{" "}
          All Rights Reserved
        </div>
      </div>

      {/* Modal 1: Board Access List Modal */}
      {isAccessModalOpen && selectedTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-blue-50/50">
              <h3 className="text-sm font-semibold text-gray-800">
                Board Access List
              </h3>
              <button
                onClick={() => setIsAccessModalOpen(false)}
                className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs hover:bg-blue-700"
              >
                ✕
              </button>
            </div>

            <div className="p-4 divide-y divide-gray-100 max-h-80 overflow-y-auto">
              {selectedTeam.serviceBoardsList.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-500">
                  No service boards assigned yet.
                </div>
              ) : (
                selectedTeam.serviceBoardsList.map((board, idx) => (
                  <div
                    key={idx}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-blue-600 font-medium truncate">
                      {board}
                    </span>
                    <button
                      onClick={() => removeBoardFromTeam(board)}
                      className="text-red-400 hover:text-red-600 p-1 transition"
                      title="Remove access"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Select Service Board Modal */}
      {isSelectBoardModalOpen && selectedTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-blue-50/50">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-gray-800">
                  Select Service Board
                </h3>
              </div>
              <button
                onClick={() => setIsSelectBoardModalOpen(false)}
                className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs hover:bg-blue-700"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <input
                  type="text"
                  disabled
                  value={selectedTeam.name}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs text-blue-600 font-medium"
                />
              </div>

              {/* Accordion / List */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="p-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between text-xs font-semibold text-gray-700">
                  <span>AI Indian Startup</span>
                  <ChevronDown className="w-4 h-4" />
                </div>

                <div className="p-2 border-b border-gray-100">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search..."
                      value={boardSearchQuery}
                      onChange={(e) => setBoardSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-md outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="p-2 max-h-48 overflow-y-auto space-y-1">
                  {PRESET_SERVICE_BOARDS.filter((b) =>
                    b.toLowerCase().includes(boardSearchQuery.toLowerCase())
                  ).map((b, idx) => {
                    const isChecked = selectedBoards.includes(b);
                    return (
                      <label
                        key={idx}
                        className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-gray-50 cursor-pointer text-xs text-gray-700"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            if (isChecked) {
                              setSelectedBoards(
                                selectedBoards.filter((item) => item !== b)
                              );
                            } else {
                              setSelectedBoards([...selectedBoards, b]);
                            }
                          }}
                          className="rounded text-blue-600 focus:ring-0"
                        />
                        <span>{b}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setIsSelectBoardModalOpen(false)}
                  className="px-4 py-2 bg-[#137BFF] text-white rounded-lg text-xs font-medium hover:bg-blue-600"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Create New Team Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-blue-50/50">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-gray-800">
                  Create New Team
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs hover:bg-blue-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Team Name<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter Team name"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe the purpose of this team..."
                  value={newTeamDescription}
                  onChange={(e) => setNewTeamDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#137BFF] text-white rounded-lg text-xs font-medium hover:bg-blue-600 shadow-sm"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
