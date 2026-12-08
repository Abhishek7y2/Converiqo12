"use client";

import React, { useState, useEffect, useCallback } from "react";
import vaultService, { MaskedVaultCredential } from "@/services/vaultService";
import {
  Search,
  Plus,
  Filter,
  MoreVertical,
  Shield,
  CheckCircle2,
  Check,
  AlertCircle,
  X,
  Lock,
  Unlock,
  Users,
  ShoppingBag,
  ExternalLink,
} from "lucide-react";

export const WhatsAppConfigurationView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    "labels" | "dispositions" | "custom_fields" | "babbler_config" | "integrations"
  >("labels");

  // Alert banner visibility
  const [showAlert, setShowAlert] = useState(true);

  // Labels Tab State (17_57_39.png)
  const [labels, setLabels] = useState([
    { id: "lbl_1", name: "Interested", active: false, description: "—", createdBy: "Charles Hamilton", updatedBy: "—", updatedAt: "28-03-2026, 01:45 AM" },
    { id: "lbl_2", name: "Maglo enquiry", active: true, description: "—", createdBy: "Charles Hamilton", updatedBy: "—", updatedAt: "03-02-2026, 12:01 PM" },
    { id: "lbl_3", name: "Enterprise VIP Routing", active: true, description: "Automated routing rule for high-value enterprise accounts", createdBy: "—", updatedBy: "Riya", updatedAt: "28-02-2026, 06:13 PM" },
    { id: "lbl_4", name: "Georgia", active: true, description: "—", createdBy: "Charles Hamilton", updatedBy: "—", updatedAt: "13-01-2026, 06:50 PM" },
  ]);
  const [labelSearch, setLabelSearch] = useState("");
  const [showAddLabelModal, setShowAddLabelModal] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");

  // Dispositions Tab State (17_57_58.png)
  const [dispositions, setDispositions] = useState([
    { id: "dsp_1", name: "Contacted - Interested", active: true, updatedBy: "Charles Hamilton", updatedAt: "18-10-2026, 03:20 PM" },
    { id: "dsp_2", name: "Call Back Later", active: true, updatedBy: "Charu Pundir", updatedAt: "12-10-2026, 11:15 AM" },
    { id: "dsp_3", name: "Wrong Number", active: true, updatedBy: "Charles Hamilton", updatedAt: "05-10-2026, 04:45 PM" },
    { id: "dsp_4", name: "Not Interested", active: true, updatedBy: "Riya", updatedAt: "28-09-2026, 02:10 PM" },
    { id: "dsp_5", name: "Escalated to Sales", active: true, updatedBy: "Charles Hamilton", updatedAt: "20-09-2026, 09:30 AM" },
  ]);
  const [showAddDispModal, setShowAddDispModal] = useState(false);
  const [newDispName, setNewDispName] = useState("");

  // Custom Fields Tab State & Modal (Screenshot 18_00_22.png)
  const [customFields, setCustomFields] = useState([
    { id: "cf_1", displayText: "Variable Value", fieldType: "Text", active: true, updatedBy: "Charles Hamilton", updatedAt: "22-10-2026, 11:30 AM" },
    { id: "cf_2", displayText: "test", fieldType: "Number", active: true, updatedBy: "Charles Hamilton", updatedAt: "15-10-2026, 02:15 PM" },
    { id: "cf_3", displayText: "Gender", fieldType: "Dropdown", active: true, updatedBy: "Riya", updatedAt: "18-09-2026, 11:50 AM" },
    { id: "cf_4", displayText: "State", fieldType: "Text", active: true, updatedBy: "User Inactive", updatedAt: "21-05-2026, 04:27 PM" },
  ]);
  const [showAddCustomFieldModal, setShowAddCustomFieldModal] = useState(false);
  const [newFieldType, setNewFieldType] = useState("Text");
  const [newFieldText, setNewFieldText] = useState("");

  // Babbler Configuration Tab State (Screenshot 17_59_13.png)
  const [selectedHierarchy, setSelectedHierarchy] = useState<
    "strict_enabled" | "strict_disabled" | "partial"
  >("strict_enabled");

  // Shopify Integration State (Screenshot 17_59_50.png)
  const [shopifyConnected, setShopifyConnected] = useState(false);

  // Phase 3: Secure Credential Vault & WhatsApp AI Config State
  const [vaultCredentials, setVaultCredentials] = useState<MaskedVaultCredential[]>([]);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [vaultConfigured, setVaultConfigured] = useState(false);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultMessage, setVaultMessage] = useState<string | null>(null);
  const [newCredProvider, setNewCredProvider] = useState("WHATSAPP_META");
  const [newCredLabel, setNewCredLabel] = useState("");
  const [newCredToken, setNewCredToken] = useState("");
  const [newCredPhoneId, setNewCredPhoneId] = useState("");

  const loadVaultAndAiConfig = useCallback(async () => {
    setVaultLoading(true);
    try {
      const [creds, aiCfg] = await Promise.all([
        vaultService.listCredentials().catch(() => []),
        vaultService.getWhatsAppAiConfig().catch(() => ({ aiEnabled: true, vaultConfigured: false })),
      ]);
      setVaultCredentials(creds);
      setAiEnabled(aiCfg.aiEnabled);
      setVaultConfigured(aiCfg.vaultConfigured);
    } finally {
      setVaultLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVaultAndAiConfig();
  }, [loadVaultAndAiConfig]);

  const handleToggleAi = async () => {
    const next = !aiEnabled;
    setAiEnabled(next);
    try {
      await vaultService.updateWhatsAppAiConfig(next);
      setVaultMessage(`WhatsApp AI Auto-Reply ${next ? "enabled" : "disabled"}.`);
    } catch {
      setAiEnabled(!next);
      setVaultMessage("Failed to update WhatsApp AI configuration.");
    }
  };

  const handleCreateCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCredLabel.trim() || !newCredToken.trim()) return;
    try {
      const secret: Record<string, string> = { accessToken: newCredToken.trim() };
      if (newCredPhoneId.trim()) secret.phoneNumberId = newCredPhoneId.trim();
      await vaultService.createCredential({
        provider: newCredProvider,
        label: newCredLabel.trim(),
        secret,
      });
      setNewCredLabel("");
      setNewCredToken("");
      setNewCredPhoneId("");
      setVaultMessage("Credential encrypted and stored in Vault.");
      await loadVaultAndAiConfig();
    } catch {
      setVaultMessage("Failed to store credential in Vault.");
    }
  };

  const handleAddLabel = () => {
    if (!newLabelName) return;
    setLabels([
      ...labels,
      {
        id: `lbl_${Date.now()}`,
        name: newLabelName,
        active: true,
        description: "Created via Portal",
        createdBy: "Charles Hamilton",
        updatedBy: "—",
        updatedAt: "Just now",
      },
    ]);
    setShowAddLabelModal(false);
    setNewLabelName("");
  };

  const handleAddCustomField = () => {
    if (!newFieldText) return;
    setCustomFields([
      ...customFields,
      {
        id: `cf_${Date.now()}`,
        displayText: newFieldText,
        fieldType: newFieldType,
        active: true,
        updatedBy: "Charles Hamilton",
        updatedAt: "Just now",
      },
    ]);
    setShowAddCustomFieldModal(false);
    setNewFieldText("");
  };

  const handleAddDisposition = () => {
    if (!newDispName) return;
    setDispositions([
      ...dispositions,
      {
        id: `dsp_${Date.now()}`,
        name: newDispName,
        active: true,
        updatedBy: "Charles Hamilton",
        updatedAt: "Just now",
      },
    ]);
    setShowAddDispModal(false);
    setNewDispName("");
  };

  return (
    <div className="space-y-6">
      {/* Top Warning Alert Banner matching Screenshot 17_57_39.png */}
      {showAlert && (
        <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-[4px] flex items-center justify-between text-xs text-blue-900 dark:text-blue-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-blue-500 shrink-0" />
            <span>
              Labels, Dispositions, and Custom Fields under Configuration are created at the Partner level. These configurations are common across all phone numbers.
            </span>
          </div>
          <button
            onClick={() => setShowAlert(false)}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs Row matching Screenshot 17_57_39.png */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "labels", label: "Labels" },
          { id: "dispositions", label: "Dispositions" },
          { id: "custom_fields", label: "Custom Fields" },
          { id: "babbler_config", label: "Babbler Configuration" },
          { id: "integrations", label: "Integrations" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === tab.id
                ? "bg-[#393E79] text-white shadow-xs"
                : "bg-white dark:bg-[#071A3B] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LABELS (Screenshot 17_57_39.png) */}
      {activeTab === "labels" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search labels..."
                value={labelSearch}
                onChange={(e) => setLabelSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#071A3B] border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 shadow-2xs focus:outline-none focus:border-[#008069]"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAddLabelModal(true)}
                className="px-4 py-2.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Label</span>
              </button>

              <button className="px-3.5 py-2.5 bg-white dark:bg-[#071A3B] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 hover:bg-gray-50">
                <Filter className="w-3.5 h-3.5 text-gray-400" />
                <span>View</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-100 dark:border-gray-800 shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-100 dark:border-gray-800 text-gray-500 dark:text-gray-400 font-bold">
                  <th className="py-3.5 px-4 font-semibold">Label Name</th>
                  <th className="py-3.5 px-4 font-semibold">Active</th>
                  <th className="py-3.5 px-4 font-semibold">Description</th>
                  <th className="py-3.5 px-4 font-semibold">Created By</th>
                  <th className="py-3.5 px-4 font-semibold">Updated By</th>
                  <th className="py-3.5 px-4 font-semibold">Updated At</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {labels.map((l) => (
                  <tr key={l.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30">
                    <td className="py-3.5 px-4 font-semibold text-gray-900 dark:text-white">
                      {l.name}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          l.active
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200"
                            : "bg-gray-100 text-gray-500 dark:bg-gray-800"
                        }`}
                      >
                        {l.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">{l.description}</td>
                    <td className="py-3.5 px-4 text-gray-600 dark:text-gray-300">{l.createdBy}</td>
                    <td className="py-3.5 px-4 text-gray-600 dark:text-gray-300">{l.updatedBy}</td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500">{l.updatedAt}</td>
                    <td className="py-3.5 px-4 text-center">
                      <button className="text-gray-400 hover:text-gray-700 dark:hover:text-white p-1">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DISPOSITIONS (Screenshot 17_57_58.png) */}
      {activeTab === "dispositions" && (
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h3 className="font-bold text-sm text-[#071A3B] dark:text-white">
                Call &amp; Message Dispositions
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Outcome tags assigned to interactions by agents.
              </p>
            </div>
            <button
              onClick={() => setShowAddDispModal(true)}
              className="px-4 py-2 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Disposition</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-100 dark:border-gray-800 text-gray-500 font-bold">
                  <th className="py-3 px-4">Disposition Name</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Updated By</th>
                  <th className="py-3 px-4">Updated At</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {dispositions.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="py-3 px-4 font-semibold text-gray-800 dark:text-gray-200">
                      {d.name}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600 dark:text-gray-400">{d.updatedBy}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-gray-400">{d.updatedAt}</td>
                    <td className="py-3 px-4 text-center">
                      <button className="text-gray-400 hover:text-gray-600 p-1">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOM FIELDS (Screenshot 17_58_15.png & 18_00_22.png) */}
      {activeTab === "custom_fields" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-[#071A3B] dark:text-white">
                Contact &amp; Lead Custom Fields
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Dynamic fields attached to customer contact cards.
              </p>
            </div>
            <button
              onClick={() => setShowAddCustomFieldModal(true)}
              className="px-4 py-2.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Custom Field</span>
            </button>
          </div>

          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-100 dark:border-gray-800 shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-100 dark:border-gray-800 text-gray-500 dark:text-gray-400 font-bold">
                  <th className="py-3.5 px-4 font-semibold">Display Text</th>
                  <th className="py-3.5 px-4 font-semibold">Field Type</th>
                  <th className="py-3.5 px-4 font-semibold">Active</th>
                  <th className="py-3.5 px-4 font-semibold">Updated By</th>
                  <th className="py-3.5 px-4 font-semibold">Updated At</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {customFields.map((cf) => (
                  <tr key={cf.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30">
                    <td className="py-3.5 px-4 font-semibold text-gray-900 dark:text-white">
                      {cf.displayText}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 dark:text-gray-300 font-medium">
                      {cf.fieldType}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 dark:text-gray-300">
                      {cf.updatedBy}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500">
                      {cf.updatedAt}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button className="text-gray-400 hover:text-gray-700 p-1">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: BABBLER CONFIGURATION (Screenshot 17_59_13.png) */}
      {activeTab === "babbler_config" && (
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs space-y-6">
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-[#071A3B] dark:text-white">
                  Hierarchy Configuration
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-[10px] font-bold border border-blue-200">
                  Per Phone Number
                </span>
              </div>

              {/* Phone Selector Dropdown matching Screenshot 17_59_13 */}
              <div className="flex items-center gap-2 p-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 text-xs font-mono font-bold">
                <span>+917303393703</span>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              Configure access and edit controls for chats and contacts associated with this phone number.
            </p>
          </div>

          {/* 3 Hierarchy Cards matching Screenshot 17_59_13.png */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Option 1: Strict Hierarchy Enabled */}
            <div
              onClick={() => setSelectedHierarchy("strict_enabled")}
              className={`p-5 rounded-[4px] border-2 cursor-pointer transition-all flex flex-col justify-between ${
                selectedHierarchy === "strict_enabled"
                  ? "border-[#393E79] dark:border-blue-500 bg-blue-50/20 dark:bg-blue-950/20 shadow-xs"
                  : "border-gray-200 dark:border-gray-700 hover:border-gray-300"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-[4px] bg-[#393E79] text-white flex items-center justify-center">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      selectedHierarchy === "strict_enabled"
                        ? "bg-[#393E79] border-transparent text-white"
                        : "border-gray-300"
                    }`}
                  >
                    {selectedHierarchy === "strict_enabled" && <Check className="w-3.5 h-3.5" />}
                  </div>
                </div>
                <h4 className="font-bold text-xs text-[#071A3B] dark:text-white mb-1.5">
                  Strict Hierarchy Enabled
                </h4>
                <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
                  Enforces existing hierarchy and scope-based access rules strictly by assignee and role.
                </p>
              </div>

              {selectedHierarchy === "strict_enabled" && (
                <div className="mt-4 pt-3 border-t border-blue-200 dark:border-blue-900/60 text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Current setting</span>
                </div>
              )}
            </div>

            {/* Option 2: Strict Hierarchy Disabled */}
            <div
              onClick={() => setSelectedHierarchy("strict_disabled")}
              className={`p-5 rounded-[4px] border-2 cursor-pointer transition-all flex flex-col justify-between ${
                selectedHierarchy === "strict_disabled"
                  ? "border-[#393E79] dark:border-blue-500 bg-blue-50/20 shadow-xs"
                  : "border-gray-200 dark:border-gray-700 hover:border-gray-300"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-[4px] bg-gray-100 dark:bg-gray-800 text-gray-600 flex items-center justify-center">
                    <Unlock className="w-4 h-4" />
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border ${
                      selectedHierarchy === "strict_disabled"
                        ? "bg-[#393E79] border-transparent"
                        : "border-gray-300"
                    }`}
                  />
                </div>
                <h4 className="font-bold text-xs text-[#071A3B] dark:text-white mb-1.5">
                  Strict Hierarchy Disabled
                </h4>
                <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
                  Users can view and edit all chats and contacts mapped to this phone number irrespective of assignee.
                </p>
              </div>
            </div>

            {/* Option 3: Partial Hierarchy */}
            <div
              onClick={() => setSelectedHierarchy("partial")}
              className={`p-5 rounded-[4px] border-2 cursor-pointer transition-all flex flex-col justify-between ${
                selectedHierarchy === "partial"
                  ? "border-[#393E79] dark:border-blue-500 bg-blue-50/20 shadow-xs"
                  : "border-gray-200 dark:border-gray-700 hover:border-gray-300"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-[4px] bg-gray-100 dark:bg-gray-800 text-gray-600 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border ${
                      selectedHierarchy === "partial"
                        ? "bg-[#393E79] border-transparent"
                        : "border-gray-300"
                    }`}
                  />
                </div>
                <h4 className="font-bold text-xs text-[#071A3B] dark:text-white mb-1.5">
                  Partial Hierarchy
                </h4>
                <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
                  Follows configured team logic and scope permissions instead of strict assignee-based access.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <span className="text-xs text-gray-400">
              Changes are saved for +917303393703
            </span>
            <button
              onClick={() => alert("Hierarchy permissions saved successfully!")}
              className="px-6 py-2 rounded-lg bg-[#008069] hover:bg-[#075E54] text-white font-bold text-xs shadow-xs transition-colors"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: INTEGRATIONS (Screenshot 17_59_50.png) */}
      {activeTab === "integrations" && (
        <div className="space-y-6">
          {/* WhatsApp AI Auto-Reply Toggle */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#137BFF]" />
                <h3 className="font-bold text-base text-[#071A3B] dark:text-white">
                  WhatsApp AI Auto-Reply (KnowledgeOrchestrator)
                </h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${vaultConfigured ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
                  {vaultConfigured ? "Meta Vault Configured" : "Meta Token Missing"}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Automatically answer inbound WhatsApp text messages using tenant RAG + KnowledgeOrchestrator when no human agent is assigned.
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleAi}
              className={`px-4 py-2 rounded-[4px] text-xs font-semibold transition-colors ${
                aiEnabled
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
            >
              {aiEnabled ? "AI Enabled" : "AI Disabled"}
            </button>
          </div>

          {/* Secure Credential Vault */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-[#071A3B] dark:text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#137BFF]" />
                  Encrypted Provider Credential Vault
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Secrets are envelope-encrypted at rest (AES-256-GCM). Only masked metadata is returned to the browser.
                </p>
              </div>
              {vaultMessage && (
                <span className="text-xs font-medium text-[#137BFF]">{vaultMessage}</span>
              )}
            </div>

            <form onSubmit={handleCreateCredential} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <select
                value={newCredProvider}
                onChange={(e) => setNewCredProvider(e.target.value)}
                className="px-3 py-2 text-xs border border-gray-200 rounded-[4px] bg-white dark:bg-[#0B2249]"
              >
                <option value="WHATSAPP_META">WHATSAPP_META</option>
                <option value="SARVAM">SARVAM</option>
                <option value="TWILIO">TWILIO</option>
                <option value="RAZORPAY">RAZORPAY</option>
                <option value="COHERE">COHERE</option>
              </select>
              <input
                type="text"
                placeholder="Label (e.g. Primary WABA)"
                value={newCredLabel}
                onChange={(e) => setNewCredLabel(e.target.value)}
                className="px-3 py-2 text-xs border border-gray-200 rounded-[4px] bg-white dark:bg-[#0B2249]"
              />
              <input
                type="password"
                placeholder="Access Token / Secret Key"
                value={newCredToken}
                onChange={(e) => setNewCredToken(e.target.value)}
                className="px-3 py-2 text-xs border border-gray-200 rounded-[4px] bg-white dark:bg-[#0B2249]"
              />
              <input
                type="text"
                placeholder="Phone Number ID (optional)"
                value={newCredPhoneId}
                onChange={(e) => setNewCredPhoneId(e.target.value)}
                className="px-3 py-2 text-xs border border-gray-200 rounded-[4px] bg-white dark:bg-[#0B2249]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#137BFF] text-white rounded-[4px] hover:bg-blue-600"
              >
                Save Encrypted
              </button>
            </form>

            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {vaultLoading ? (
                <div className="py-4 text-xs text-gray-500">Loading encrypted credentials...</div>
              ) : vaultCredentials.length === 0 ? (
                <div className="py-4 text-xs text-gray-500">No credentials stored in Vault yet.</div>
              ) : (
                vaultCredentials.map((cred) => (
                  <div key={cred.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[#071A3B] dark:text-white">{cred.provider}</span>
                      <span className="mx-2 text-gray-400">•</span>
                      <span>{cred.label}</span>
                      <span className="mx-2 font-mono text-gray-500">{cred.maskedHint}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">v{cred.keyVersion}</span>
                      {!cred.isActive && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-600">Disabled</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await vaultService.validateCredential(cred.id);
                          setVaultMessage(res.valid ? `Validated ${cred.label} (${res.maskedHint})` : `Invalid: ${res.reason}`);
                        }}
                        className="px-2.5 py-1 rounded border border-gray-200 hover:bg-gray-50"
                      >
                        Validate
                      </button>
                      {cred.isActive && (
                        <button
                          type="button"
                          onClick={async () => {
                            await vaultService.disableCredential(cred.id);
                            await loadVaultAndAiConfig();
                          }}
                          className="px-2.5 py-1 rounded border border-amber-200 text-amber-700 hover:bg-amber-50"
                        >
                          Disable
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await vaultService.deleteCredential(cred.id);
                          await loadVaultAndAiConfig();
                        }}
                        className="px-2.5 py-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Shopify Card matching Screenshot 17_59_50.png */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-[4px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-7 h-7 text-emerald-600" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-[#071A3B] dark:text-white">
                    Shopify
                  </h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    shopifyConnected
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-gray-100 text-gray-500 border border-gray-200"
                  }`}>
                    {shopifyConnected ? "Connected" : "Not connected"}
                  </span>
                </div>
                <p className="text-xs text-gray-500 max-w-xl leading-relaxed">
                  Connect your Shopify store to automatically sync products, send abandoned cart recovery notifications, and deliver automated order status alerts on WhatsApp.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShopifyConnected(!shopifyConnected);
                alert(shopifyConnected ? "Shopify store disconnected." : "Connecting to Shopify OAuth gateway...");
              }}
              className="px-6 py-2.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs shrink-0 transition-colors"
            >
              {shopifyConnected ? "Disconnect" : "Connect"}
            </button>
          </div>

          {/* Webhook & Meta Cloud API Credentials */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-[#071A3B] dark:text-white">
              Webhook &amp; Meta Cloud API Credentials
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[11px] text-gray-500 block mb-1">Webhook Callback URL</label>
                <input
                  type="text"
                  readOnly
                  value="https://api.converiqo.ai/v1/whatsapp/webhook/callback/7303393703"
                  className="w-full p-2.5 font-mono text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-500 block mb-1">Verify Token</label>
                <input
                  type="text"
                  readOnly
                  value=""
                  placeholder="Configured via WHATSAPP_VERIFY_TOKEN env"
                  className="w-full p-2.5 font-mono text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POPUP: Create New Custom Field (Screenshot 18_00_22.png) */}
      {showAddCustomFieldModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-md w-full shadow-2xl border border-gray-100 dark:border-gray-800 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-bold text-sm text-[#071A3B] dark:text-white">
                Create New Custom Field
              </h3>
              <button onClick={() => setShowAddCustomFieldModal(false)} className="p-1 rounded text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 pt-4 mb-6">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Field Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none"
                >
                  <option>Text</option>
                  <option>Number</option>
                  <option>Dropdown</option>
                  <option>Date</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  <span>Display Text <span className="text-red-500">*</span></span>
                  <span className="text-gray-400 text-[10px]">Max 100 characters</span>
                </div>
                <input
                  type="text"
                  placeholder="Write name here"
                  value={newFieldText}
                  onChange={(e) => setNewFieldText(e.target.value)}
                  maxLength={100}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAddCustomFieldModal(false)}
                className="flex-1 py-2.5 text-xs font-bold rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddCustomField}
                className="flex-1 py-2.5 text-xs font-bold rounded-lg bg-[#008069] hover:bg-[#075E54] text-white shadow-xs transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP: Add Label Modal */}
      {showAddLabelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-md w-full shadow-2xl border border-gray-100 dark:border-gray-800 animate-in fade-in-50 zoom-in-95">
            <h3 className="font-bold text-sm text-[#071A3B] dark:text-white mb-3">
              Add Label
            </h3>
            <input
              type="text"
              placeholder="Label name (e.g. VIP Enterprise)"
              value={newLabelName}
              onChange={(e) => setNewLabelName(e.target.value)}
              className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowAddLabelModal(false)}
                className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddLabel}
                className="px-4 py-2 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                Save Label
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP: Add Disposition Modal */}
      {showAddDispModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-md w-full shadow-2xl border border-gray-100 dark:border-gray-800 animate-in fade-in-50 zoom-in-95">
            <h3 className="font-bold text-sm text-[#071A3B] dark:text-white mb-3">
              Add Disposition
            </h3>
            <input
              type="text"
              placeholder="Disposition name (e.g. Interested - Follow up)"
              value={newDispName}
              onChange={(e) => setNewDispName(e.target.value)}
              className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowAddDispModal(false)}
                className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddDisposition}
                className="px-4 py-2 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                Save Disposition
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
