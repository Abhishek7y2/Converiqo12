"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  Plus,
  ChevronDown,
  X,
  ChevronsLeft,
  ChevronsRight,
  ChevronRight,
  UserCheck,
} from "lucide-react";

interface TeamMember {
  id: string;
  name: string;
  role: string;
}

const INITIAL_MEMBERS: TeamMember[] = [
  { id: "1", name: "Oliver Grant", role: "Agent" },
  { id: "2", name: "Arya Demo", role: "Maintainer" },
  { id: "3", name: "Manager", role: "Team leader" },
  { id: "4", name: "Maintainer", role: "Admin" },
  { id: "5", name: "Prakash", role: "Admin" },
  { id: "6", name: "Prakash", role: "Admin" },
  { id: "7", name: "Prakash", role: "Admin" },
  { id: "8", name: "sachmann singh", role: "Agent" },
  { id: "9", name: "kriti khan", role: "Maintainer" },
  { id: "10", name: "Vinayak Tripathi", role: "Team leader" },
  { id: "11", name: "Rajiv dixit", role: "Agent" },
  { id: "12", name: "Raniji", role: "Agent" },
  { id: "13", name: "Raniji", role: "Agent" },
  { id: "14", name: "Raniji", role: "Agent" },
  { id: "15", name: "Raniji", role: "Agent" },
  { id: "16", name: "Charles Hamilton", role: "Admin" },
  { id: "17", name: "Abhishek Gupta", role: "Team leader" },
  { id: "18", name: "Dheeraj Chauhan", role: "Agent" },
  { id: "19", name: "Aastha Goyal", role: "Maintainer" },
  { id: "20", name: "Rahul Bhadoria", role: "Agent" },
  { id: "21", name: "Jonny English", role: "Agent" },
  { id: "22", name: "Utkarsh Singh", role: "Agent" },
  { id: "23", name: "Santosh", role: "Agent" },
];

interface MappedBoard {
  id: string;
  name: string;
  defaultMember: string;
}

const INITIAL_MAPPED_BOARDS: MappedBoard[] = [
  {
    id: "b1",
    name: "Career Counseling Cell",
    defaultMember: "Charles Hamilton",
  },
  {
    id: "b2",
    name: "Digital Marketing 1",
    defaultMember: "Charles Hamilton",
  },
  {
    id: "b3",
    name: "Finance1",
    defaultMember: "Charles Hamilton",
  },
  {
    id: "b4",
    name: "Edutech Board",
    defaultMember: "",
  },
  {
    id: "b5",
    name: "Courses-UG",
    defaultMember: "Charles Hamilton",
  },
  {
    id: "b6",
    name: "Healthcare 1",
    defaultMember: "Charles Hamilton",
  },
];

export default function TeamDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const teamId = params?.id as string;

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [mappedBoards, setMappedBoards] = useState<MappedBoard[]>([]);

  React.useEffect(() => {
    let mounted = true;
    import("@/services/api/api-client").then(({ apiClient }) => {
      apiClient
        .get("/api/v1/admin/users")
        .then((res) => {
          if (!mounted || !Array.isArray(res.data?.items)) return;
          setMembers(
            res.data.items.map((u: any) => ({
              id: u.id,
              name: u.name || u.email,
              email: u.email,
              role: u.role || "Agent",
              status: u.status || "Active",
            }))
          );
        })
        .catch(() => {});
      apiClient
        .get("/api/v1/admin/config/service_boards")
        .then((res) => {
          if (mounted && Array.isArray(res.data?.data)) setMappedBoards(res.data.data);
        })
        .catch(() => {});
    });
    return () => {
      mounted = false;
    };
  }, [teamId]);

  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("Agent");

  const handleRoleChange = (memberId: string, newRole: string) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m))
    );
  };

  const handleClearDefaultMember = (boardId: string) => {
    setMappedBoards((prev) =>
      prev.map((b) => (b.id === boardId ? { ...b, defaultMember: "" } : b))
    );
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const newMember: TeamMember = {
      id: String(Date.now()),
      name: newMemberName.trim(),
      role: newMemberRole,
    };
    setMembers((prev) => [newMember, ...prev]);
    setNewMemberName("");
    setIsAddUserModalOpen(false);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top back navigation */}
      <div className="px-6 py-3 border-b border-gray-100 bg-white">
        <Link
          href="/team-management"
          className="inline-flex items-center gap-1 text-xs text-[#137BFF] font-medium hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>
      </div>

      <div className="p-6 flex-1 space-y-6 max-w-7xl w-full mx-auto">
        {/* Header Bar */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">
            {teamId === "6" ? "National Sales Team" : `Team #${teamId}`}
          </h1>

          <button
            onClick={() => setIsAddUserModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#137BFF] hover:bg-blue-600 text-white rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <span>Add User</span>
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Card 1: Users Table */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <tbody className="divide-y divide-gray-100 text-xs text-gray-800">
                {members.slice(0, rowsPerPage).map((member) => (
                  <tr
                    key={member.id}
                    className="hover:bg-blue-50/20 transition-colors"
                  >
                    <td className="py-3 px-6 font-medium text-gray-800 w-1/2">
                      {member.name}
                    </td>
                    <td className="py-2.5 px-6 text-right w-1/2">
                      <div className="inline-block relative w-48 text-left">
                        <select
                          value={member.role}
                          onChange={(e) =>
                            handleRoleChange(member.id, e.target.value)
                          }
                          className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-700 outline-none focus:border-blue-500 pr-8"
                        >
                          <option value="Agent">Agent</option>
                          <option value="Maintainer">Maintainer</option>
                          <option value="Team leader">Team leader</option>
                          <option value="Admin">Admin</option>
                          <option value="Manager">Manager</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-600">
            <div>Count: {members.length}</div>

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

              <span>Page {currentPage} of 2</span>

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
                  onClick={() => setCurrentPage(2)}
                  className="p-1 rounded hover:bg-gray-100 text-gray-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage(2)}
                  className="p-1 rounded hover:bg-gray-100 text-gray-700"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Mapped Service Boards */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-gray-900">
            Mapped Service Boards
          </h2>

          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/60">
                  <th className="py-3 px-6 w-1/2">SERVICE BOARD</th>
                  <th className="py-3 px-6 w-1/2 text-right">DEFAULT MEMBER</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-gray-800">
                {mappedBoards.map((board) => (
                  <tr
                    key={board.id}
                    className="hover:bg-blue-50/20 transition-colors"
                  >
                    <td className="py-3 px-6 font-medium text-gray-800">
                      {board.name}
                    </td>
                    <td className="py-2 px-6 text-right">
                      <div className="inline-flex items-center relative w-56 text-left">
                        {board.defaultMember ? (
                          <div className="w-full flex items-center justify-between border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-800 shadow-sm">
                            <span className="truncate">{board.defaultMember}</span>
                            <div className="flex items-center gap-1 text-gray-400">
                              <button
                                onClick={() => handleClearDefaultMember(board.id)}
                                className="hover:text-red-500 p-0.5"
                                title="Clear"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <ChevronDown className="w-3.5 h-3.5 pointer-events-none" />
                            </div>
                          </div>
                        ) : (
                          <select
                            onChange={(e) => {
                              const val = e.target.value;
                              setMappedBoards((prev) =>
                                prev.map((b) =>
                                  b.id === board.id
                                    ? { ...b, defaultMember: val }
                                    : b
                                )
                              );
                            }}
                            className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-400 outline-none focus:border-blue-500 pr-8"
                          >
                            <option value="">Select Default Member</option>
                            <option value="Charles Hamilton">
                              Charles Hamilton
                            </option>
                            <option value="Abhishek Gupta">
                              Abhishek Gupta
                            </option>
                            <option value="Dheeraj Chauhan">
                              Dheeraj Chauhan
                            </option>
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Watermark Footer */}
        <div className="pt-8 text-center text-xs text-gray-400">
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>{" "}
          All Rights Reserved
        </div>
      </div>

      {/* Add User Modal */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-blue-50/50">
              <h3 className="text-sm font-semibold text-gray-800">
                Add User to Team
              </h3>
              <button
                onClick={() => setIsAddUserModalOpen(false)}
                className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs hover:bg-blue-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddMember} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  User Name<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter User Name"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Role
                </label>
                <select
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500 bg-white"
                >
                  <option value="Agent">Agent</option>
                  <option value="Maintainer">Maintainer</option>
                  <option value="Team leader">Team leader</option>
                  <option value="Admin">Admin</option>
                  <option value="Manager">Manager</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#137BFF] text-white rounded-lg text-xs font-medium hover:bg-blue-600 shadow-sm"
                >
                  Add User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
