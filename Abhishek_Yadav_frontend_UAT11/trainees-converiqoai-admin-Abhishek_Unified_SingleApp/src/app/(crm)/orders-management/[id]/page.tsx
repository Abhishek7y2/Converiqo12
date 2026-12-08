"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ChevronLeft,
  ExternalLink,
  MapPin,
  Package,
  Clock,
  Truck,
} from "lucide-react";

interface OrderLineItem {
  id: string;
  name: string;
  sku: string;
  qty: number;
  rate: number;
  discount: number;
  total: number;
}

interface OrderDetailData {
  orderNumber: string;
  customerName: string;
  orderDate: string;
  orderStatus: "Order Verified" | "Draft" | "Pending" | "Completed";
  orderTotal: number;
  shipTo: string;
  lineItems: OrderLineItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  paymentMode: string;
  paymentType: string;
  amountPaid: number;
  amountDue: number;
  paymentStatus: string;
  awbNumber: string;
  shipmentStatus: string;
  rtoRisk: string;
  eventTimelineText: string;
}

export default function OrderDetailPage() {
  const params = useParams();
  const orderId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);
  const [activeShipmentTab, setActiveShipmentTab] = useState<
    "Tracking" | "Activity"
  >("Activity");

  const [order, setOrder] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = React.useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const { default: apiClient } = await import("@/services/api/api-client");
      const res = await apiClient.get(`/api/v1/orders/${encodeURIComponent(orderId)}`);
      const d = res.data?.data || res.data?.order || res.data;
      if (!d || !d.id) {
        throw new Error("Order not found");
      }
      const mappedItems: OrderLineItem[] = Array.isArray(d.items)
        ? d.items.map((it: any, idx: number) => ({
            id: String(it.id || idx + 1),
            name: it.name || it.product?.name || "Item",
            sku: it.sku || it.product?.sku || "—",
            qty: Number(it.quantity ?? it.qty ?? 1),
            rate: Number(it.unitPrice ?? it.rate ?? 0),
            discount: Number(it.discount ?? 0),
            total: Number(it.totalPrice ?? it.total ?? Number(it.quantity ?? 1) * Number(it.unitPrice ?? 0)),
          }))
        : [];
      setOrder({
        orderNumber: d.orderNumber || `ORD-${String(d.id).slice(0, 8)}`,
        customerName: d.contact?.name || d.customerName || "Customer",
        orderDate: d.createdAt ? new Date(d.createdAt).toLocaleString() : "—",
        orderStatus: d.orderStatus || d.status || "PENDING",
        orderTotal: Number(d.totalAmount ?? d.orderTotal ?? 0),
        shipTo: d.shippingAddress || d.shipTo || "Not Set",
        lineItems: mappedItems,
        subtotal: Number(d.subtotal ?? d.subTotal ?? d.totalAmount ?? 0),
        tax: Number(d.taxAmount ?? d.tax ?? 0),
        shipping: Number(d.shippingCost ?? d.shipping ?? 0),
        discount: Number(d.discountAmount ?? d.discount ?? 0),
        paymentMode: d.paymentMode || "online",
        paymentType: d.paymentType || "full_payment",
        amountPaid: Number(d.amountPaid ?? 0),
        amountDue: Number(d.amountDue ?? d.totalAmount ?? 0),
        paymentStatus: d.paymentStatus || d.status || "PENDING",
        awbNumber: d.awbNumber || "—",
        shipmentStatus: d.shipmentStatus || "Pending",
        rtoRisk: d.rtoRisk || "—",
        eventTimelineText: d.eventTimelineText || "No tracking events recorded yet",
      });
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load order details");
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  React.useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  if (loading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center bg-[#F8FAFC] text-sm text-gray-500">
        Loading order details...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex flex-col min-h-[360px] items-center justify-center gap-3 bg-[#F8FAFC] p-6">
        <div className="text-sm font-semibold text-red-600">{error || "Order not found"}</div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => void loadOrder()}
            className="px-4 py-2 rounded bg-[#137BFF] text-white text-xs font-semibold hover:bg-blue-600"
          >
            Retry
          </button>
          <Link
            href="/orders-management"
            className="px-4 py-2 rounded border border-gray-200 bg-white text-xs font-semibold text-gray-700"
          >
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top Back navigation */}
      <div className="px-6 py-3 border-b border-gray-100 bg-white">
        <Link
          href="/orders-management"
          className="inline-flex items-center gap-1 text-xs text-[#137BFF] font-medium hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>
      </div>

      <div className="p-6 flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Header Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight">
                {order.orderNumber}
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                {order.customerName} · {order.orderDate}
              </p>
              <div className="mt-2.5">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    order.orderStatus === "Order Verified"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {order.orderStatus}
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-2xl font-bold text-gray-900">
                ₹{order.orderTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-gray-400 mt-0.5">Order total</div>
              <div className="mt-2">
                <Link
                  href="/crm-leads"
                  className="inline-flex items-center gap-1 text-xs text-[#137BFF] hover:underline font-medium"
                >
                  <span>Visit Lead</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* Customer & Addresses */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 border-b border-gray-100 pb-3">
              <MapPin className="w-4 h-4 text-blue-600" />
              <span>Customer & addresses</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="text-gray-500">Customer</div>
              <div className="md:col-span-2 font-medium text-gray-900 text-right md:text-right">
                {order.customerName}
              </div>

              <div className="text-gray-500">Ship to</div>
              <div className="md:col-span-2 text-gray-700 text-right md:text-right">
                {order.shipTo}
              </div>
            </div>
          </div>

          {/* Line items Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 border-b border-gray-100 pb-3">
              <Package className="w-4 h-4 text-blue-600" />
              <span>Line items</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-gray-400 font-semibold border-b border-gray-100 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5">PRODUCT</th>
                    <th className="py-2.5 text-center">QTY</th>
                    <th className="py-2.5 text-right">RATE</th>
                    <th className="py-2.5 text-center">DISCOUNT</th>
                    <th className="py-2.5 text-right">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {order.lineItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3">
                        <div className="font-medium text-gray-900">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {item.sku}
                        </div>
                      </td>
                      <td className="py-3 text-center">{item.qty}</td>
                      <td className="py-3 text-right">
                        ₹
                        {item.rate.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-3 text-center">
                        {item.discount > 0 ? `₹${item.discount}` : "—"}
                      </td>
                      <td className="py-3 text-right font-medium">
                        ₹
                        {item.total.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Calculations Breakdown */}
            <div className="border-t border-gray-100 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>
                  ₹
                  {order.subtotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tax</span>
                <span>₹0.00</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span>₹0.00</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Discount</span>
                <span>₹0.00</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-gray-900 pt-2 border-t border-gray-100">
                <span>Total</span>
                <span>
                  ₹
                  {order.orderTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 border-b border-gray-100 pb-3">
              <Clock className="w-4 h-4 text-blue-600" />
              <span>Payment</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Payment mode</span>
                <span className="font-medium text-gray-900">
                  {order.paymentMode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Payment type</span>
                <span className="font-medium text-gray-900">
                  {order.paymentType}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Grand total</span>
                <span className="font-medium text-gray-900">
                  ₹
                  {order.orderTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Amount paid</span>
                <span className="font-medium text-gray-900">
                  ₹
                  {order.amountPaid.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Amount due</span>
                <span className="font-medium text-gray-900">
                  ₹
                  {order.amountDue.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-gray-500">Status</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    order.paymentStatus === "Order Verified"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {order.paymentStatus}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col) - Shipment & Tracking */}
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 border-b border-gray-100 pb-3">
              <Truck className="w-4 h-4 text-blue-600" />
              <span>Shipment & tracking</span>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-gray-400 text-[11px]">AWB Number</div>
                  <div className="font-medium text-gray-900 mt-1">
                    {order.awbNumber}
                  </div>
                </div>
                <div>
                  <div className="text-gray-400 text-[11px] text-right">
                    Status
                  </div>
                  <div className="mt-1">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                      {order.shipmentStatus}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-gray-400 text-[11px]">RTO risk</div>
                <div className="mt-1">
                  {order.rtoRisk === "Low Risk" ? (
                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                      Low Risk
                    </span>
                  ) : (
                    <span className="text-gray-500">—</span>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100">
                <div className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold mb-2">
                  EVENT TIMELINE
                </div>
                <p className="text-[11px] text-gray-500 mb-3">
                  {order.eventTimelineText}
                </p>

                {/* Tabs */}
                <div className="flex items-center bg-gray-100 rounded-lg p-1 text-xs">
                  <button
                    onClick={() => setActiveShipmentTab("Tracking")}
                    className={`flex-1 py-1.5 rounded-md font-medium text-center transition ${
                      activeShipmentTab === "Tracking"
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    Tracking
                  </button>
                  <button
                    onClick={() => setActiveShipmentTab("Activity")}
                    className={`flex-1 py-1.5 rounded-md font-medium text-center transition ${
                      activeShipmentTab === "Activity"
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    Activity
                  </button>
                </div>

                <div className="py-8 text-center text-xs text-gray-400">
                  No activity recorded yet
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Watermark Footer */}
      <div className="py-6 text-center text-xs text-gray-400">
        © 2026{" "}
        <span className="text-[#137BFF] font-medium">
          Converiqo. Powered by ORBIT Enterprise Technologies.
        </span>{" "}
        All Rights Reserved
      </div>
    </div>
  );
}
