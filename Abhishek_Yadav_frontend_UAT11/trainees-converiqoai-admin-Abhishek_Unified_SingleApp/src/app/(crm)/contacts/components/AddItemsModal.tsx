"use client";

import React, { useState, useEffect } from "react";
import apiClient from "@/services/api/api-client";
import {
  Package,
  X,
  Search,
  Check,
  Plus,
  Minus,
  Trash2,
} from "lucide-react";

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  stock: number;
  price: number;
  imageUrl?: string;
}

export interface CartItem {
  product: ProductItem;
  quantity: number;
}

interface AddItemsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (items: CartItem[]) => void;
}

export default function AddItemsModal({
  isOpen,
  onClose,
  onAddToCart,
}: AddItemsModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    setLoading(true);
    setError(null);
    apiClient
      .get("/api/v1/products")
      .then((res) => {
        if (!mounted) return;
        const raw = res.data?.products || res.data?.data || res.data?.items || [];
        const list: ProductItem[] = (Array.isArray(raw) ? raw : []).map((p: any) => ({
          id: String(p.id),
          name: p.name || p.title || "Unnamed Product",
          sku: p.sku || p.code || String(p.id).slice(0, 8),
          stock: Number(p.stockQuantity ?? p.stock ?? p.quantity ?? 100),
          price: Number(p.price ?? p.unitPrice ?? 0),
          imageUrl: p.imageUrl || p.image || undefined,
        }));
        setProducts(list);
      })
      .catch((err: any) => {
        if (!mounted) return;
        setError(err?.response?.data?.message || err?.message || "Failed to load products");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);

  const isProductSelected = (productId: string) =>
    cart.some((item) => item.product.id === productId);

  const toggleProduct = (product: ProductItem) => {
    if (product.stock === 0) return; // Prevent selection of out-of-stock items
    setCart((prev) => {
      const exists = prev.find((item) => item.product.id === product.id);
      if (exists) {
        return prev.filter((item) => item.product.id !== product.id);
      } else {
        return [...prev, { product, quantity: 1 }];
      }
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: Math.min(newQty, item.product.stock) } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleConfirm = () => {
    if (cart.length === 0) return;
    onAddToCart(cart);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-2xs animate-in fade-in duration-150 select-none font-sans"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#0E1C33] rounded-[8px] border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header: Pale Blue background matching Screenshot 1 */}
        <div className="px-6 py-3.5 bg-[#EEF5FF] dark:bg-[#13243F] border-b border-[#E0EDFF] dark:border-gray-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-[4px] bg-[#137BFF] text-white flex items-center justify-center shadow-2xs">
              <Package className="w-3.5 h-3.5" />
            </div>
            <h2 className="text-[15px] font-bold text-[#071A3B] dark:text-white">
              Add Items
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 rounded-full bg-[#137BFF] hover:bg-[#0B5FD3] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[3]" />
          </button>
        </div>

        {/* Modal Body: Split 2 Columns matching Screenshot 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 min-h-[380px] overflow-hidden divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-800">
          {/* LEFT COLUMN: Product Selection */}
          <div className="p-4 flex flex-col overflow-hidden">
            {/* Search Input */}
            <div className="relative mb-3 shrink-0">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search products"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0A1526] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#137BFF]"
              />
            </div>

            {/* Product List */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-2">
              {filteredProducts.map((p) => {
                const selected = isProductSelected(p.id);
                const isOutOfStock = p.stock === 0;

                return (
                  <div
                    key={p.id}
                    onClick={() => !isOutOfStock && toggleProduct(p)}
                    className={`p-2.5 rounded-[4px] border flex items-center justify-between text-xs transition-colors ${
                      isOutOfStock
                        ? "opacity-60 bg-gray-50/50 dark:bg-gray-800/30 border-gray-200 dark:border-gray-800 cursor-not-allowed"
                        : selected
                        ? "bg-[#E8F1FF] dark:bg-blue-950/60 border-[#137BFF] cursor-pointer"
                        : "hover:bg-gray-50 dark:hover:bg-gray-800/50 border-gray-200 dark:border-gray-800 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Checkbox */}
                      <div
                        className={`w-4 h-4 rounded-[2px] border flex items-center justify-center shrink-0 ${
                          selected
                            ? "bg-[#137BFF] border-[#137BFF] text-white"
                            : "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                        }`}
                      >
                        {selected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>

                      {/* Thumbnail */}
                      <div className="w-10 h-10 rounded border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 overflow-hidden shrink-0">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <Package className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div>
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          SKU: {p.sku} · Stock: {p.stock}
                        </div>
                        {isOutOfStock && (
                          <div className="text-[10px] font-semibold text-red-500 mt-0.5">
                            Out of stock
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Price */}
                    <div className="font-semibold text-gray-800 dark:text-gray-200 text-xs shrink-0 pl-2">
                      ₹ {p.price.toLocaleString("en-IN")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Selected Items */}
          <div className="p-4 flex flex-col overflow-hidden bg-white dark:bg-[#0E1C33]">
            {/* Header matching Screenshot 1 */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800 shrink-0">
              <h3 className="font-bold text-gray-900 dark:text-white text-xs">
                Selected Items ({cart.length})
              </h3>
              <span className="text-gray-500 text-xs">
                Total Quantity: {totalQuantity}
              </span>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto py-2">
              {cart.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-400 text-xs text-center py-12">
                  No items selected yet
                </div>
              ) : (
                <div className="space-y-2">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="p-2.5 rounded border border-gray-200 dark:border-gray-800 bg-[#F8FAFD] dark:bg-[#13243F]/40 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold text-gray-900 dark:text-white truncate">
                          {item.product.name}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          ₹ {item.product.price.toLocaleString("en-IN")} each
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {/* Quantity controls */}
                        <div className="flex items-center border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-[#0E1C33]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, -1)}
                            className="p-1 hover:bg-gray-100 text-gray-600 dark:text-gray-300"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 font-semibold text-xs text-gray-800 dark:text-gray-100">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, 1)}
                            disabled={item.quantity >= item.product.stock}
                            className="p-1 hover:bg-gray-100 text-gray-600 dark:text-gray-300 disabled:opacity-40"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Total */}
                        <span className="font-bold text-gray-800 dark:text-gray-100 min-w-[60px] text-right">
                          ₹ {(item.product.price * item.quantity).toLocaleString("en-IN")}
                        </span>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => removeItem(item.product.id)}
                          className="text-gray-400 hover:text-red-600 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer matching Screenshot 1 */}
        <div className="px-6 py-3 bg-[#F8FAFD] dark:bg-[#13243F] border-t border-gray-200 dark:border-gray-800 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={cart.length === 0}
            className={`px-5 py-2 rounded-[4px] text-white text-xs font-bold shadow-xs transition-colors ${
              cart.length === 0
                ? "bg-[#93C5FD] dark:bg-blue-900/50 cursor-not-allowed"
                : "bg-[#137BFF] hover:bg-[#0B5FD3] cursor-pointer"
            }`}
          >
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
}
