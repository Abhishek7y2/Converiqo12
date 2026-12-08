"use client";

import React, { useState, useEffect, useCallback } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { Plus, Package } from "lucide-react";
import AddItemsModal, { CartItem } from "./AddItemsModal";

export interface ContactOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalAmount: number;
  totalQuantity: number;
  status: string;
}

interface OrdersTabProps {
  contactId: string;
  contact: CrmContactRecord;
  onNotify?: (msg: string) => void;
}

export default function OrdersTab({ contactId, contact, onNotify }: OrdersTabProps) {
  const [orders, setOrders] = useState<ContactOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddItemsModalOpen, setIsAddItemsModalOpen] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = contact.phone || contact.email || contact.name || contactId;
      const res = await apiClient.get(
        `/api/v1/orders?search=${encodeURIComponent(q)}&limit=50`
      );
      const raw = res.data?.orders || res.data?.data || res.data?.items || [];
      const mapped: ContactOrder[] = (Array.isArray(raw) ? raw : []).map((o: any) => ({
        id: String(o.id),
        orderNumber: o.orderNumber || `ORD-${String(o.id).slice(0, 6)}`,
        createdAt: o.createdAt ? new Date(o.createdAt).toLocaleString() : "",
        totalAmount: Number(o.totalAmount || 0),
        totalQuantity: Array.isArray(o.items)
          ? o.items.reduce((s: number, it: any) => s + Number(it.quantity || 1), 0)
          : Number(o.totalQuantity || 1),
        status: o.status || "PENDING",
      }));
      setOrders(mapped);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, [contactId, contact.phone, contact.email, contact.name]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleItemsAdded = async (items: CartItem[]) => {
    if (items.length === 0) return;
    try {
      await apiClient.post("/api/v1/orders", {
        customerName: contact.name,
        customerPhone: contact.phone || undefined,
        customerEmail: contact.email || undefined,
        contactId,
        items: items.map((it) => ({
          productId: it.product.id,
          name: it.product.name,
          quantity: it.quantity,
          unitPrice: it.product.price,
        })),
      });
      setIsAddItemsModalOpen(false);
      onNotify?.(`Order created with ${items.length} item(s).`);
      await fetchOrders();
    } catch (err: any) {
      onNotify?.(err?.response?.data?.message || err?.message || "Failed to create order");
    }
  };

  return (
    <div className="w-full pt-4 space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
        <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200">
          Orders ({orders.length})
        </h4>
        <button
          type="button"
          onClick={() => setIsAddItemsModalOpen(true)}
          className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Order</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void fetchOrders()} className="underline font-semibold">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="w-full min-h-[240px] flex items-center justify-center text-center">
          <p className="text-xs text-gray-500">
            No orders yet. Click{" "}
            <button
              type="button"
              onClick={() => setIsAddItemsModalOpen(true)}
              className="text-[#137BFF] hover:underline font-semibold"
            >
              + Create Order
            </button>{" "}
            to add one.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {orders.map((ord) => (
            <div
              key={ord.id}
              className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-3">
                <Package className="w-4 h-4 text-[#137BFF]" />
                <div>
                  <div className="font-semibold text-gray-800 dark:text-gray-100">
                    {ord.orderNumber}
                  </div>
                  <div className="text-gray-500">{ord.createdAt}</div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold">₹{ord.totalAmount.toLocaleString("en-IN")}</span>
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                  {ord.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <AddItemsModal
        isOpen={isAddItemsModalOpen}
        onClose={() => setIsAddItemsModalOpen(false)}
        onAddToCart={(items) => void handleItemsAdded(items)}
      />
    </div>
  );
}
