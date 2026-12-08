"use client";

import React, { useEffect, useState, useMemo } from "react";
import { apiClient } from "@/services/api/api-client";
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
  Shield,
  ArrowUp,
  X,
  Eye,
  EyeOff,
  UserCheck,
  Check,
} from "lucide-react";

export interface MagloUser {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  cloudAgentNumber?: string;
  isActive: boolean;
}

const INITIAL_USERS: MagloUser[] = [
  {
    id: "423",
    name: "Charles Hamilton",
    role: "Admin",
    email: "charles.hamilton@cambridgeheights.co.uk",
    phone: "+919311634345",
    cloudAgentNumber: "0606683990004",
    isActive: true,
  },
  {
    id: "424",
    name: "Victoria Langford",
    role: "Team Leader",
    email: "victoria.langford^@cambridgeheights.co.uk",
    phone: "+447911223344",
    cloudAgentNumber: "00394929",
    isActive: true,
  },
  {
    id: "427",
    name: "Oliver Grant",
    role: "Agent",
    email: "oliver.grant@cambridgeheights.co.uk",
    phone: "+447900112201",
    isActive: true,
  },
  {
    id: "440",
    name: "Jack Walker",
    role: "Agent",
    email: "kritiarya010@gmail.com",
    phone: "+447900113215",
    isActive: true,
  },
  {
    id: "474",
    name: "Aditya",
    role: "Manager",
    email: "aditya@cambridgeheights.co.uk",
    phone: "+917272868635",
    isActive: true,
  },
  {
    id: "506",
    name: "Prashant Abhishek",
    role: "Maintainer",
    email: "prashant.abhishek1@makunaiglobal.ai",
    phone: "+91-88268-04464",
    isActive: true,
  },
  {
    id: "512",
    name: "test",
    role: "Agent",
    email: "charles.hamilton@cambridgeheights.com",
    phone: "+918103492952",
    isActive: true,
  },
  {
    id: "524",
    name: "sdfghh",
    role: "Manager",
    email: "dfghhjk@gmsasdfuiol.com",
    phone: "+912345678998",
    isActive: true,
  },
  {
    id: "530",
    name: "Rahul Bhadoria",
    role: "Maintainer",
    email: "rahulbhadauria00@gmail.com",
    phone: "+919355791685",
    isActive: true,
  },
  {
    id: "591",
    name: "Jonny English",
    role: "Manager",
    email: "jonny.english@gmail.com",
    phone: "+918946780990",
    isActive: true,
  },
  {
    id: "592",
    name: "Advaitt",
    role: "Agent",
    email: "charles.hamilton@cambridgeheights.co.usa",
    phone: "+917868590989",
    isActive: true,
  },
  {
    id: "640",
    name: "Santosh",
    role: "Agent",
    email: "santosh.misraa08@gmail.com",
    phone: "+917905788483",
    isActive: true,
  },
  {
    id: "641",
    name: "maglo",
    role: "Manager",
    email: "maglo@example.com",
    phone: "+916897654345",
    isActive: false,
  },
  {
    id: "644",
    name: "Ashoka",
    role: "Agent",
    email: "ashokathegreat@makunaiglobal.ai",
    phone: "+919311634346",
    cloudAgentNumber: "0607182380007",
    isActive: false,
  },
  {
    id: "646",
    name: "Ravi",
    role: "Manager",
    email: "rani@gmail.com",
    phone: "+919984285966",
    isActive: false,
  },
  {
    id: "647",
    name: "Sharvil",
    role: "Manager",
    email: "sharvil@gmail.com",
    phone: "+919984285967",
    isActive: false,
  },
  {
    id: "662",
    name: "srist",
    role: "Manager",
    email: "charle.hamilton@cambridgeheights.co.uk",
    phone: "+918987893922",
    isActive: false,
  },
  {
    id: "731",
    name: "Utkarsh Singhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    role: "Team Leader",
    email: "utksrsh.srivastava@makunaiglobal.ai",
    phone: "+917880651943",
    isActive: false,
  },
  {
    id: "738",
    name: "saurav",
    role: "Manager",
    email: "saurav@gmail.com",
    phone: "+919818905343",
    isActive: false,
  },
  {
    id: "739",
    name: "sahil",
    role: "Agent",
    email: "sahil@makunaiglobal.ai",
    phone: "+917585858958",
    isActive: false,
  },
];

export default function UserManagementPage() {
  const [users, setUsers] = useState<MagloUser[]>([]);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/users")
      .then((res) => {
        if (!mounted || !Array.isArray(res.data?.items)) return;
        setUsers(
          res.data.items.map((u: any) => ({
            id: u.id,
            name: u.name || u.email,
            role: u.role || "Member",
            email: u.email,
            phone: u.phone || "-",
            isActive: u.status === "Active",
          }))
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Add User Modal State
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Form Fields
  const [formData, setFormData] = useState({
    name: "",
    email: "charles.hamilton@cambridgeheights.co.uk",
    phone: "",
    cloudAgentNumber: "",
    partner: "Cambridge Heights",
    role: "Select Role",
    parent: "Select Parent",
    country: "Select Country",
    state: "Select State",
    city: "Select City",
    password: "",
    confirmPassword: "",
    team: "Select Team",
    timeZone: "Select Time Zone",
  });

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchSearch =
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.phone.includes(searchQuery) ||
        u.id.includes(searchQuery);

      const matchRole =
        filterRole === "All" ||
        u.role.toLowerCase() === filterRole.toLowerCase();

      const matchStatus =
        filterStatus === "All" ||
        (filterStatus === "Active" ? u.isActive : !u.isActive);

      return matchSearch && matchRole && matchStatus;
    });
  }, [users, searchQuery, filterRole, filterStatus]);

  const activeCount = 12;
  const inactiveCount = 8;

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    const newUser: MagloUser = {
      id: String(Math.floor(740 + Math.random() * 100)),
      name: formData.name.trim(),
      role: formData.role !== "Select Role" ? formData.role : "Agent",
      email: formData.email.trim(),
      phone: formData.phone || "+919876543210",
      cloudAgentNumber: formData.cloudAgentNumber || undefined,
      isActive: true,
    };

    setUsers([newUser, ...users]);
    setIsAddUserOpen(false);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top Filter and Actions Bar */}
      <div className="px-6 py-4 border-b border-gray-200 bg-white flex flex-wrap items-center justify-between gap-4">
        {/* Left Search & Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <select className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-700 outline-none pr-8">
              <option>All columns</option>
              <option>Name</option>
              <option>Email</option>
              <option>Phone</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search all columns..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:border-blue-500"
            />
          </div>

          <div className="relative">
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-700 outline-none pr-8"
            >
              <option value="All">Agent</option>
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Maintainer">Maintainer</option>
              <option value="Team Leader">Team Leader</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-700 outline-none pr-8"
            >
              <option value="All">Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <div className="relative">
            <select className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-700 outline-none pr-8">
              <option>Role</option>
              <option>Admin</option>
              <option>Manager</option>
              <option>Agent</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Right Counters & Buttons */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 text-gray-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              {activeCount} Active
            </span>
            <span className="flex items-center gap-1.5 text-gray-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-red-500"></span>
              {inactiveCount} Inactive
            </span>
          </div>

          <button className="flex items-center gap-2 px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white hover:bg-gray-50 transition shadow-sm">
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
            <span>View</span>
          </button>

          <button
            onClick={() => setIsAddUserOpen(true)}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-[#137BFF] hover:bg-blue-600 text-white rounded-lg text-xs font-semibold transition shadow-sm"
          >
            <span>Add User</span>
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="p-6 flex-1">
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/60">
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>USER ID</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>NAME</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>ROLE</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>EMAIL</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>PHONE</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>CLOUD AGENT NUMBER</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 text-xs text-gray-800">
                {filteredUsers.slice(0, rowsPerPage).map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-blue-50/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-medium text-gray-700">
                      {user.id}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-gray-900 max-w-[200px] truncate">
                      {user.name}
                    </td>
                    <td className="py-3.5 px-4 text-gray-700">{user.role}</td>
                    <td className="py-3.5 px-4 text-gray-600 max-w-xs truncate">
                      {user.email}
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 whitespace-nowrap">
                      {user.phone}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {user.cloudAgentNumber || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-600">
            <div>Count: 161</div>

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

              <span>Page {currentPage} of 9</span>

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
                  onClick={() => setCurrentPage(9)}
                  className="p-1 rounded hover:bg-gray-100 text-gray-700"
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

      {/* Floating Action Buttons */}
      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button
          onClick={() => setIsAddUserOpen(true)}
          className="w-12 h-12 rounded-full bg-[#137BFF] hover:bg-blue-600 text-white shadow-lg flex items-center justify-center transition hover:scale-105"
          title="Add User"
        >
          <Plus className="w-6 h-6" />
        </button>

        <button
          onClick={scrollToTop}
          className="w-12 h-12 rounded-full bg-[#137BFF] hover:bg-blue-600 text-white shadow-lg flex items-center justify-center transition hover:scale-105"
          title="Scroll to Top"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      </div>

      {/* Add User Modal (4 columns) */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-blue-50/50">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-gray-800">
                  Add User
                </h3>
              </div>
              <button
                onClick={() => setIsAddUserOpen(false)}
                className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs hover:bg-blue-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* Row 1 */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Name<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter Name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Email<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500 text-gray-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Phone Number<span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white">
                    <span className="px-2.5 text-xs text-gray-600 bg-gray-50 border-r border-gray-200">
                      🇮🇳 +91
                    </span>
                    <input
                      type="tel"
                      required
                      placeholder=""
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      className="w-full px-2 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Cloud Agent Number
                  </label>
                  <input
                    type="text"
                    placeholder="Enter cloud agent number"
                    value={formData.cloudAgentNumber}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        cloudAgentNumber: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                  />
                </div>

                {/* Row 2 */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Partner<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formData.partner}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs bg-gray-50 text-gray-700 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Role<span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select Role">Select Role</option>
                    <option value="Team leader">Team leader</option>
                    <option value="Maintainer">Maintainer</option>
                    <option value="Manager">Manager</option>
                    <option value="Agent">Agent</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Parent<span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.parent}
                    onChange={(e) =>
                      setFormData({ ...formData, parent: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select Parent">Select Parent</option>
                    <option value="Charles Hamilton">Charles Hamilton</option>
                    <option value="Victoria Langford">Victoria Langford</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Country
                  </label>
                  <select
                    value={formData.country}
                    onChange={(e) =>
                      setFormData({ ...formData, country: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select Country">Select Country</option>
                    <option value="India">India</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="United States">United States</option>
                  </select>
                </div>

                {/* Row 3 */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    State
                  </label>
                  <select
                    value={formData.state}
                    onChange={(e) =>
                      setFormData({ ...formData, state: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select State">Select State</option>
                    <option value="Delhi">Delhi</option>
                    <option value="Uttar Pradesh">Uttar Pradesh</option>
                    <option value="Maharashtra">Maharashtra</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    City
                  </label>
                  <select
                    value={formData.city}
                    onChange={(e) =>
                      setFormData({ ...formData, city: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select City">Select City</option>
                    <option value="New Delhi">New Delhi</option>
                    <option value="Noida">Noida</option>
                    <option value="Mumbai">Mumbai</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Password<span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="••••••••••••"
                      value={formData.password}
                      onChange={(e) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none pr-8"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-2.5 text-gray-400"
                    >
                      {showPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Confirm Password<span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      placeholder=""
                      value={formData.confirmPassword}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          confirmPassword: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none pr-8"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="absolute right-2.5 top-2.5 text-gray-400"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Row 4 */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Team<span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.team}
                    onChange={(e) =>
                      setFormData({ ...formData, team: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select Team">Select Team</option>
                    <option value="National Sales Team">National Sales Team</option>
                    <option value="Verification Team">Verification Team</option>
                    <option value="Dispatch Team">Dispatch Team</option>
                    <option value="OFD Team">OFD Team</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Time Zone
                  </label>
                  <select
                    value={formData.timeZone}
                    onChange={(e) =>
                      setFormData({ ...formData, timeZone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white text-gray-700"
                  >
                    <option value="Select Time Zone">Select Time Zone</option>
                    <option value="Asia/Kolkata">
                      Asia/Kolkata (GMT +05:30)
                    </option>
                    <option value="UTC">UTC (GMT +00:00)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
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
