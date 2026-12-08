"use client";

import React, { useState, useEffect } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { MapPin, Plus, Trash2, X } from "lucide-react";

export interface AddressItem {
  id: string;
  type: string;
  street: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  isDefault?: boolean;
}

interface AddressesTabProps {
  contactId: string;
  contact: CrmContactRecord;
  onNotify?: (msg: string) => void;
}

export default function AddressesTab({
  contactId,
  contact,
  onNotify,
}: AddressesTabProps) {
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    type: "Billing",
    street: "",
    city: "",
    state: "",
    country: "India",
    postalCode: "",
  });

  useEffect(() => {
    const metaAddresses = (contact as any)?.metadata?.addresses;
    if (Array.isArray(metaAddresses) && metaAddresses.length > 0) {
      setAddresses(metaAddresses);
    } else if (contact.address || contact.city || contact.state) {
      setAddresses([
        {
          id: "primary",
          type: "Primary",
          street: contact.address || "",
          city: contact.city || "",
          state: contact.state || "",
          country: contact.country || "India",
          postalCode: "",
          isDefault: true,
        },
      ]);
    } else {
      setAddresses([]);
    }
  }, [contact]);

  const persistAddresses = async (next: AddressItem[], successMsg: string) => {
    setSaving(true);
    setError(null);
    const primary = next.find((a) => a.isDefault) || next[0];
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, {
        address: primary?.street || "",
        city: primary?.city || "",
        state: primary?.state || "",
        country: primary?.country || "India",
        metadata: {
          ...((contact as any).metadata || {}),
          addresses: next,
        },
      });
      setAddresses(next);
      onNotify?.(successMsg);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save addresses";
      setError(msg);
      onNotify?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.street || !form.city) return;
    const newAddress: AddressItem = {
      id: "addr-" + Date.now(),
      type: form.type,
      street: form.street,
      city: form.city,
      state: form.state || "",
      country: form.country || "India",
      postalCode: form.postalCode || "",
      isDefault: addresses.length === 0,
    };
    await persistAddresses([...addresses, newAddress], "Address saved.");
    setIsModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    const next = addresses.filter((a) => a.id !== id);
    await persistAddresses(next, "Address removed.");
  };

  return (
    <div className="w-full pt-3 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200">
          Addresses ({addresses.length})
        </h3>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-blue-600 text-white font-semibold text-xs inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Address</span>
        </button>
      </div>

      {error && (
        <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {addresses.length === 0 ? (
        <div className="w-full min-h-[220px] flex flex-col items-center justify-center border border-dashed border-gray-200 dark:border-gray-700 rounded-lg p-6 text-center">
          <MapPin className="w-6 h-6 text-gray-400 mb-2" />
          <p className="text-xs text-gray-500">No addresses saved for this contact yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-gray-800 dark:text-gray-100">
                  {addr.type} {addr.isDefault ? "• Default" : ""}
                </div>
                <div className="text-gray-600 dark:text-gray-300">{addr.street}</div>
                <div className="text-gray-500">
                  {[addr.city, addr.state, addr.postalCode, addr.country].filter(Boolean).join(", ")}
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDelete(addr.id)}
                className="text-gray-400 hover:text-red-600 p-1"
                title="Remove address"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveManual(e)}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-lg p-5 space-y-3 shadow-xl border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">Add Address</h4>
              <button type="button" onClick={() => setIsModalOpen(false)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Street / Line 1 *"
              required
              value={form.street}
              onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="City *"
                required
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
              />
              <input
                type="text"
                placeholder="State"
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Postal Code"
                value={form.postalCode}
                onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
              />
              <input
                type="text"
                placeholder="Country"
                value={form.country}
                onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3 py-1.5 rounded border text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 rounded bg-[#137BFF] text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Address"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
