"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, UserPlus, Eye, EyeOff } from "lucide-react";

export const WhatsAppUserManagementCreateView: React.FC = () => {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [partner, setPartner] = useState("ORBIT Enterprise");
  const [role, setRole] = useState("Agent");
  const [reportingManager, setReportingManager] = useState("Charles Hamilton");
  const [country, setCountry] = useState("India");
  const [state, setState] = useState("Delhi");
  const [city, setCity] = useState("New Delhi");
  const [designation, setDesignation] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      alert("Please fill in required fields.");
      return;
    }
    if (password && password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }
    alert(`User "${fullName}" added successfully!`);
    router.push("/whatsapp/user-management");
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/user-management"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Users</span>
        </Link>
      </div>

      <div className="max-w-4xl space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#071A3B] dark:text-white tracking-tight">
            Add Enterprise User
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Provision agent, manager, or supervisor account for your ORBIT WhatsApp workspace.
          </p>
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            {/* Email */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="agent@converiqo.ai"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Phone Number *
              </label>
              <div className="flex items-center border border-gray-300 dark:border-gray-700 rounded-[4px] overflow-hidden bg-white dark:bg-gray-800 h-8">
                <span className="px-2.5 h-full text-xs font-semibold bg-gray-50 dark:bg-gray-700/50 border-r border-gray-300 dark:border-gray-700 flex items-center gap-1">
                  <span>🇮🇳</span>
                  <span>+91</span>
                </span>
                <input
                  type="tel"
                  placeholder="9876543210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full h-full px-2.5 text-xs font-mono text-gray-800 dark:text-white bg-transparent focus:outline-none"
                />
              </div>
            </div>

            {/* Partner */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Organization / Partner *
              </label>
              <select
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
                className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              >
                <option value="ORBIT Enterprise">ORBIT Enterprise</option>
                <option value="Cambridge Heights">Cambridge Heights</option>
                <option value="Makunai Global">Makunai Global</option>
              </select>
            </div>

            {/* Role */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Role *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              >
                <option value="Admin">Admin</option>
                <option value="Manager">Manager</option>
                <option value="Agent">Agent</option>
                <option value="Supervisor">Supervisor</option>
              </select>
            </div>

            {/* Reporting Manager */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Reporting Manager
              </label>
              <select
                value={reportingManager}
                onChange={(e) => setReportingManager(e.target.value)}
                className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              >
                <option value="Charles Hamilton">Charles Hamilton (Admin)</option>
                <option value="Charu Pundir">Charu Pundir (Lead Manager)</option>
                <option value="Self">None / Self</option>
              </select>
            </div>

            {/* Country */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Country
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              >
                <option value="India">India</option>
                <option value="United States">United States</option>
                <option value="United Arab Emirates">United Arab Emirates</option>
                <option value="United Kingdom">United Kingdom</option>
              </select>
            </div>

            {/* State */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                State
              </label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            {/* City */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            {/* Designation */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Designation
              </label>
              <input
                type="text"
                placeholder="e.g. Senior Enterprise Support Executive"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            {/* Password */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Set initial password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white pr-8 focus:outline-none focus:border-[#008069]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Confirm initial password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={() => router.push("/whatsapp/user-management")}
              className="h-8 px-5 rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 px-5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add User</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
