"use client";

import React, { useState, useEffect } from "react";
import { X, Building2, Globe, Mail, Phone, MapPin, ShieldCheck } from "lucide-react";
import { Organization } from "@/types/organization";
import Button from "@/components/ui/button/Button";

export interface AddOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (org: Organization) => void;
  initialOrg?: Organization | null;
}

export default function AddOrganizationModal({
  isOpen,
  onClose,
  onSave,
  initialOrg,
}: AddOrganizationModalProps) {
  const [name, setName] = useState(initialOrg?.name || "");
  const [email, setEmail] = useState(initialOrg?.email || "");
  const [phone, setPhone] = useState(initialOrg?.phone || "");
  const [industry, setIndustry] = useState(initialOrg?.industry || "Education");
  const [category, setCategory] = useState(initialOrg?.category || "K-12 Schools");
  const [assignee, setAssignee] = useState(initialOrg?.accountOwner || "Abh");
  const [employeeCount, setEmployeeCount] = useState(String(initialOrg?.employeeCount || "50-100"));
  const [hqAddress, setHqAddress] = useState(initialOrg?.hqAddress || "");
  const [country, setCountry] = useState(initialOrg?.country || "India");
  const [state, setState] = useState(initialOrg?.state || "");
  const [city, setCity] = useState(initialOrg?.city || "");
  const [fax, setFax] = useState(initialOrg?.fax || "");
  const [gstin, setGstin] = useState(initialOrg?.gstin || "");
  const [taxNumber, setTaxNumber] = useState(initialOrg?.taxNumber || "");
  const [linkedin, setLinkedin] = useState(initialOrg?.linkedin || "");
  const [instagram, setInstagram] = useState(initialOrg?.instagram || "");
  const [facebook, setFacebook] = useState(initialOrg?.facebook || "");
  const [website, setWebsite] = useState(initialOrg?.website || "");

  useEffect(() => {
    if (isOpen) {
      setName(initialOrg?.name || "");
      setEmail(initialOrg?.email || "");
      setPhone(initialOrg?.phone || "");
      setIndustry(initialOrg?.industry || "Education");
      setCategory(initialOrg?.category || "K-12 Schools");
      setAssignee(initialOrg?.accountOwner || "Abh");
      setEmployeeCount(String(initialOrg?.employeeCount || "50-100"));
      setHqAddress(initialOrg?.hqAddress || "");
      setCountry(initialOrg?.country || "India");
      setState(initialOrg?.state || "");
      setCity(initialOrg?.city || "");
      setFax(initialOrg?.fax || "");
      setGstin(initialOrg?.gstin || "");
      setTaxNumber(initialOrg?.taxNumber || "");
      setLinkedin(initialOrg?.linkedin || "");
      setInstagram(initialOrg?.instagram || "");
      setFacebook(initialOrg?.facebook || "");
      setWebsite(initialOrg?.website || "");
    }
  }, [initialOrg, isOpen]);

  if (!isOpen) return null;

  const isEdit = !!initialOrg;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newOrg: Organization = {
      id: initialOrg?.id || `org-${Date.now()}`,
      name: name.trim(),
      email: email.trim() || `info@${name.toLowerCase().replace(/[^a-z]/g, "")}.com`,
      phone: phone.trim() || "+91 90000 00000",
      industry,
      category,
      status: initialOrg?.status || "Active",
      accountOwner: assignee,
      employeeCount,
      hqAddress,
      country,
      state,
      city,
      fax,
      gstin,
      taxNumber,
      linkedin,
      instagram,
      facebook,
      website: website.trim() || `https://${name.toLowerCase().replace(/[^a-z]/g, "")}.com`,
      contactsCount: initialOrg?.contactsCount || 0,
      onboardedOn: initialOrg?.onboardedOn || new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      totalRevenue: initialOrg?.totalRevenue || 0,
    };

    onSave(newOrg);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.45))" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-3xl rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-[var(--radius-sm,2px)] bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white m-0">
                {isEdit ? "Edit Account" : "Add Account"}
              </h3>
              <p className="text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 m-0">
                {isEdit ? "Update organization details and ownership." : "Create a new corporate organisation account with company details and ownership."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs max-h-[82vh] overflow-y-auto">
          {/* Row 1: Account Name, Email, Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Account Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter Account name"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3] font-mono"
              />
            </div>
          </div>

          {/* Row 2: Industry, Category, Assignee */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Industry
              </label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="Education">Education</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Logistics">Logistics</option>
                <option value="Technology">Technology</option>
                <option value="Finance">Finance</option>
                <option value="Retail">Retail</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="K-12 Schools">K-12 Schools</option>
                <option value="Online Higher Education">Online Higher Education</option>
                <option value="Online">Online</option>
                <option value="Healthcare Logistics">Healthcare Logistics</option>
                <option value="Diagnostic Center">Diagnostic Center</option>
                <option value="Domestic Freight">Domestic Freight</option>
                <option value="Enterprise Software">Enterprise Software</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Assignee *
              </label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="Abh">Abh</option>
                <option value="suresh raina">suresh raina</option>
                <option value="Aastha Goyal">Aastha Goyal</option>
                <option value="Abhishek Gupta">Abhishek Gupta</option>
                <option value="Charles Hamilton">Charles Hamilton</option>
              </select>
            </div>
          </div>

          {/* Row 3: Employee Count, Company Website URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Employee Count *
              </label>
              <select
                value={employeeCount}
                onChange={(e) => setEmployeeCount(e.target.value)}
                className="w-full h-8 px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              >
                <option value="1-10">1-10</option>
                <option value="10-50">10-50</option>
                <option value="50-100">50-100</option>
                <option value="100-250">100-250</option>
                <option value="250-500">250-500</option>
                <option value="500-1000">500-1000</option>
                <option value="1000+">1000+</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Company Website URL *
              </label>
              <input
                type="url"
                required
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Enter your company website URL (e.g. https://...)"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>
          </div>

          {/* Row 4: HQ Address, Country, State, City */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                HQ Address
              </label>
              <input
                type="text"
                value={hqAddress}
                onChange={(e) => setHqAddress(e.target.value)}
                placeholder="Enter your address"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Country
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Select country"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                State / City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Select city"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>
          </div>

          {/* Row 5: Tax / Legal Numbers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                GSTIN / CIN / TAN
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="Enter your GSTIN/CIN/TAN"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3] font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Tax Number
              </label>
              <input
                type="text"
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value)}
                placeholder="Enter your tax number"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3] font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Fax
              </label>
              <input
                type="text"
                value={fax}
                onChange={(e) => setFax(e.target.value)}
                placeholder="Enter your fax number"
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>
          </div>

          {/* Row 6: Social Profiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                LinkedIn Profile
              </label>
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/company/..."
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Instagram Profile
              </label>
              <input
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Facebook Profile
              </label>
              <input
                type="url"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3]"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <Button variant="primary" size="md" type="submit">
              {isEdit ? "Update Account" : "Save Account"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

