"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord, ContactStatus } from "@/types/contact";
import ContactProfileHeader from "../components/ContactProfileHeader";
import ContactLeftPanel from "../components/ContactLeftPanel";
import ContactTabsNav, { ContactTabKey } from "../components/ContactTabsNav";
import ContactDetailsTab from "../components/ContactDetailsTab";
import AddressesTab from "../components/AddressesTab";
import OrdersTab from "../components/OrdersTab";
import DealsTab from "../components/DealsTab";
import DocumentsTab from "../components/DocumentsTab";
import FollowUpsTab from "../components/FollowUpsTab";
import ContactHistoryTab from "../components/ContactHistoryTab";
import AddItemsModal, { CartItem } from "../components/AddItemsModal";

export default function ContactDetailPage() {
  const params = useParams();
  const router = useRouter();
  const contactId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);

  const [contact, setContact] = useState<CrmContactRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ContactTabKey>("details");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isGlobalAddItemsOpen, setIsGlobalAddItemsOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const fetchContact = useCallback(async () => {
    if (!contactId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(`/api/v1/contacts/${encodeURIComponent(contactId)}`);
      const d = res.data?.contact || res.data?.data || res.data;
      if (!d || !d.id) {
        throw new Error("Contact record not found");
      }
      setContact({
        ...d,
        id: d.id,
        name: d.name || `${d.firstName || ""} ${d.lastName || ""}`.trim() || "Unnamed Contact",
        firstName: d.firstName || "",
        lastName: d.lastName || "",
        email: d.email || d.businessEmail || "",
        phone: d.phone || "",
        accountName: d.organization?.name || d.accountName || "",
        accountId: d.organizationId || d.accountId,
        status: (d.status || "New") as ContactStatus,
        subStatus: d.subStatus || "Untouched",
        assignee: d.assignee || "Unassigned",
        role: d.role || "Member",
        department: d.department || "General",
        country: d.country || "India",
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        "Failed to load contact details";
      setError(msg);
      setContact(null);
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    void fetchContact();
  }, [fetchContact]);

  const handleUpdateStatus = async (status: string, subStatus: string) => {
    if (!contact) return;
    const previous = contact;
    setContact({ ...contact, status: status as ContactStatus, subStatus });
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, {
        status,
        subStatus,
      });
      showToast(`Status updated to ${status} (${subStatus})`);
    } catch (err: unknown) {
      setContact(previous);
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message || "Failed to update status";
      showToast(msg);
    }
  };

  const handleUpdateAssignee = async (assignee: string) => {
    if (!contact) return;
    const previous = contact;
    setContact({ ...contact, assignee });
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, { assignee });
      showToast(`Assignee updated to ${assignee}`);
    } catch (err: unknown) {
      setContact(previous);
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message || "Failed to update assignee";
      showToast(msg);
    }
  };

  const handleUpdatePersonalDetails = async (updated: Partial<CrmContactRecord>) => {
    if (!contact) return;
    const previous = contact;
    setContact({ ...contact, ...updated });
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, updated);
      showToast("Personal details updated successfully.");
    } catch (err: unknown) {
      setContact(previous);
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message || "Failed to update personal details";
      showToast(msg);
    }
  };

  const handleActionClick = (action: string) => {
    if (!contact) return;
    if (action === "phone") {
      if (!contact.phone) {
        showToast("No phone number available for this contact.");
        return;
      }
      window.open(`tel:${contact.phone}`, "_self");
    } else if (action === "message") {
      router.push(`/inbox?contactId=${encodeURIComponent(contact.id)}`);
    } else if (action === "calendar") {
      setActiveTab("followups");
    } else if (action === "whatsapp") {
      if (!contact.phone) {
        showToast("No phone number available for WhatsApp.");
        return;
      }
      window.open(`https://wa.me/${contact.phone.replace(/[^0-9]/g, "")}`, "_blank");
    } else if (action === "gmail") {
      if (!contact.email) {
        showToast("No email address available for this contact.");
        return;
      }
      window.open(`mailto:${contact.email}`, "_blank");
    }
  };

  const handleGlobalCreateOrder = async (items: CartItem[]) => {
    if (!contact || items.length === 0) return;
    try {
      await apiClient.post("/api/v1/orders", {
        customerName: contact.name,
        customerPhone: contact.phone || undefined,
        customerEmail: contact.email || undefined,
        contactId: contact.id,
        items: items.map((it) => ({
          productId: it.product.id,
          name: it.product.name,
          quantity: it.quantity,
          unitPrice: it.product.price,
        })),
      });
      showToast(`Order created with ${items.length} item(s).`);
      setIsGlobalAddItemsOpen(false);
      setActiveTab("orders");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message || "Failed to create order";
      showToast(msg);
    }
  };

  const isTwoColumnLayout =
    activeTab === "details" ||
    activeTab === "addresses" ||
    activeTab === "deals" ||
    activeTab === "documents";

  if (loading) {
    return (
      <div className="w-full min-h-[360px] flex items-center justify-center">
        <div className="text-sm text-gray-500">Loading contact details...</div>
      </div>
    );
  }

  if (error || !contact) {
    return (
      <div className="w-full min-h-[360px] flex flex-col items-center justify-center gap-3 p-6">
        <div className="text-sm font-semibold text-red-600">
          {error || "Contact not found"}
        </div>
        <button
          type="button"
          onClick={() => void fetchContact()}
          className="px-4 py-2 rounded bg-[#137BFF] text-white text-xs font-semibold hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 animate-in fade-in">
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[4px] shadow-lg text-xs font-semibold bg-gray-900 text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      <ContactProfileHeader
        contact={contact}
        activeTab={activeTab}
        onUpdateStatus={handleUpdateStatus}
        onUpdateAssignee={handleUpdateAssignee}
        onActionClick={handleActionClick}
      />

      <ContactTabsNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        onCreateOrderClick={() => setIsGlobalAddItemsOpen(true)}
      />

      <div className="w-full">
        {isTwoColumnLayout ? (
          <div className="flex flex-col lg:flex-row items-stretch gap-6 pt-1">
            <ContactLeftPanel
              contact={contact}
              onUpdatePersonalDetails={handleUpdatePersonalDetails}
            />

            <div className="hidden lg:block w-[2px] bg-[#137BFF] self-stretch shrink-0 rounded-full" />

            <div className="flex-1 min-w-0">
              {activeTab === "details" && (
                <ContactDetailsTab contactId={contact.id} contact={contact} onNotify={showToast} />
              )}
              {activeTab === "addresses" && (
                <AddressesTab contactId={contact.id} contact={contact} onNotify={showToast} />
              )}
              {activeTab === "deals" && (
                <DealsTab contactId={contact.id} contact={contact} onNotify={showToast} />
              )}
              {activeTab === "documents" && (
                <DocumentsTab contactId={contact.id} contact={contact} onNotify={showToast} />
              )}
            </div>
          </div>
        ) : (
          <div className="w-full pt-1">
            {activeTab === "orders" && (
              <OrdersTab contactId={contact.id} contact={contact} onNotify={showToast} />
            )}
            {activeTab === "followups" && (
              <FollowUpsTab contactId={contact.id} contact={contact} onNotify={showToast} />
            )}
            {activeTab === "history" && (
              <ContactHistoryTab contactId={contact.id} contact={contact} />
            )}
          </div>
        )}
      </div>

      <AddItemsModal
        isOpen={isGlobalAddItemsOpen}
        onClose={() => setIsGlobalAddItemsOpen(false)}
        onAddToCart={(items) => void handleGlobalCreateOrder(items)}
      />
    </div>
  );
}
