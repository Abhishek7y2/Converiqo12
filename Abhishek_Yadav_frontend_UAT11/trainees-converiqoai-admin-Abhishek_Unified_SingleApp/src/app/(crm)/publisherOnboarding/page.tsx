"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  Building2,
  MapPin,
  User,
  Eye,
  EyeOff,
  Check,
  ChevronDown,
} from "lucide-react";

export default function PublisherOnboardingPage() {
  // Publisher Details
  const [companyName, setCompanyName] = useState("");

  // Office Address
  const [officeLine1, setOfficeLine1] = useState("");
  const [officeLine2, setOfficeLine2] = useState("");
  const [officePincode, setOfficePincode] = useState("");
  const [officeCountry, setOfficeCountry] = useState("India");
  const [officeState, setOfficeState] = useState("");
  const [officeCity, setOfficeCity] = useState("");

  // Billing Address
  const [sameAsOffice, setSameAsOffice] = useState(false);
  const [billingLine1, setBillingLine1] = useState("");
  const [billingLine2, setBillingLine2] = useState("");
  const [billingPincode, setBillingPincode] = useState("");
  const [billingCountry, setBillingCountry] = useState("India");
  const [billingState, setBillingState] = useState("");
  const [billingCity, setBillingCity] = useState("");

  // User Details
  const [userName, setUserName] = useState("");
  const [phone, setPhone] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Success indicators
  const [savedSection, setSavedSection] = useState<string | null>(null);

  const handleSave = (section: string) => {
    setSavedSection(section);
    setTimeout(() => setSavedSection(null), 2500);
  };

  const handleToggleSame = (checked: boolean) => {
    setSameAsOffice(checked);
    if (checked) {
      setBillingLine1(officeLine1);
      setBillingLine2(officeLine2);
      setBillingPincode(officePincode);
      setBillingCountry(officeCountry);
      setBillingState(officeState);
      setBillingCity(officeCity);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-8 max-w-5xl mx-auto w-full flex-1 flex flex-col space-y-8">
        {/* Back Link */}
        <div>
          <Link
            href="/publishers"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#137BFF] hover:underline"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>
        </div>

        {/* 1. PUBLISHER DETAILS */}
        <div className="bg-white border border-gray-200/80 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-gray-700" />
              <h2 className="text-[15px] font-bold text-gray-800 tracking-wider uppercase">
                PUBLISHER DETAILS
              </h2>
            </div>
            <button
              onClick={() => handleSave("publisher")}
              className="px-5 py-2 bg-[#7EA8F8] hover:bg-[#6897f2] text-white text-[13px] font-medium rounded-lg transition shadow-sm flex items-center gap-1.5"
            >
              {savedSection === "publisher" && <Check className="w-4 h-4" />}
              <span>Save & Onboard</span>
            </button>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
              Company Legal Name<span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="Enter company legal name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] transition"
            />
          </div>
        </div>

        {/* 2. ADDRESS DETAILS */}
        <div className="bg-white border border-gray-200/80 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gray-700" />
              <h2 className="text-[15px] font-bold text-gray-800 tracking-wider uppercase">
                ADDRESS DETAILS
              </h2>
            </div>
            <button
              onClick={() => handleSave("address")}
              className="px-6 py-2 bg-[#7EA8F8] hover:bg-[#6897f2] text-white text-[13px] font-medium rounded-lg transition shadow-sm flex items-center gap-1.5"
            >
              {savedSection === "address" && <Check className="w-4 h-4" />}
              <span>Save</span>
            </button>
          </div>

          {/* Office Address */}
          <div className="mb-6">
            <h3 className="text-[14px] font-semibold text-gray-800 mb-3">
              Office Address
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Address Line 1<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter address line 1"
                  value={officeLine1}
                  onChange={(e) => setOfficeLine1(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Address Line 2
                </label>
                <input
                  type="text"
                  placeholder="Enter address line 2"
                  value={officeLine2}
                  onChange={(e) => setOfficeLine2(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Area Pincode<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter area pincode"
                  value={officePincode}
                  onChange={(e) => setOfficePincode(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Country<span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={officeCountry}
                    onChange={(e) => setOfficeCountry(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-700 outline-none focus:border-[#137BFF] appearance-none"
                  >
                    <option value="India">India</option>
                    <option value="United States">United States</option>
                    <option value="United Kingdom">United Kingdom</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  State<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Select state..."
                  value={officeState}
                  onChange={(e) => setOfficeState(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  City<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Select city..."
                  value={officeCity}
                  onChange={(e) => setOfficeCity(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
            </div>
          </div>

          {/* Billing Address */}
          <div className="pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[14px] font-semibold text-gray-800">
                Billing Address
              </h3>
              <label className="flex items-center gap-2 text-[13px] text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sameAsOffice}
                  onChange={(e) => handleToggleSame(e.target.checked)}
                  className="rounded text-[#137BFF] focus:ring-0"
                />
                <span>Same as Office Address</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Address Line 1<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter address line 1"
                  value={billingLine1}
                  onChange={(e) => setBillingLine1(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Address Line 2
                </label>
                <input
                  type="text"
                  placeholder="Enter address line 2"
                  value={billingLine2}
                  onChange={(e) => setBillingLine2(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Area Pincode<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter area pincode"
                  value={billingPincode}
                  onChange={(e) => setBillingPincode(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Country<span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={billingCountry}
                    onChange={(e) => setBillingCountry(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-700 outline-none focus:border-[#137BFF] appearance-none"
                  >
                    <option value="India">India</option>
                    <option value="United States">United States</option>
                    <option value="United Kingdom">United Kingdom</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  State<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Select state..."
                  value={billingState}
                  onChange={(e) => setBillingState(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  City<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Select city..."
                  value={billingCity}
                  onChange={(e) => setBillingCity(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 3. USER DETAILS */}
        <div className="bg-white border border-gray-200/80 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-gray-700" />
              <h2 className="text-[15px] font-bold text-gray-800 tracking-wider uppercase">
                USER DETAILS
              </h2>
            </div>
            <button
              onClick={() => handleSave("user")}
              className="px-6 py-2 bg-[#7EA8F8] hover:bg-[#6897f2] text-white text-[13px] font-medium rounded-lg transition shadow-sm flex items-center gap-1.5"
            >
              {savedSection === "user" && <Check className="w-4 h-4" />}
              <span>Save</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                User Name<span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Enter user name"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Phone Number<span className="text-red-500">*</span>
              </label>
              <div className="flex items-center border border-gray-200 rounded-lg bg-white overflow-hidden focus-within:border-[#137BFF]">
                <span className="px-3 text-xs bg-gray-50 border-r border-gray-200 text-gray-700 py-2">
                  🇮🇳 +91
                </span>
                <input
                  type="text"
                  placeholder="Enter phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] text-gray-800 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Phone Number (Alternative)
              </label>
              <div className="flex items-center border border-gray-200 rounded-lg bg-white overflow-hidden focus-within:border-[#137BFF]">
                <span className="px-3 text-xs bg-gray-50 border-r border-gray-200 text-gray-700 py-2">
                  🇮🇳 +91
                </span>
                <input
                  type="text"
                  placeholder="Enter alternative phone"
                  value={altPhone}
                  onChange={(e) => setAltPhone(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] text-gray-800 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Email ID<span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Password<span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Confirm Password<span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <p className="text-[12px] text-gray-500 text-center mt-4">
            Password must include uppercase,lowercase, number, special character & must be 8+ characters long
          </p>
        </div>

        {/* Footer Watermark */}
        <div className="mt-8 text-center text-xs text-gray-400">
          © 2026 <span className="text-[#137BFF] font-medium">Converiqo. Powered by ORBIT Enterprise Technologies.</span> All Rights Reserved
        </div>
      </div>
    </div>
  );
}
