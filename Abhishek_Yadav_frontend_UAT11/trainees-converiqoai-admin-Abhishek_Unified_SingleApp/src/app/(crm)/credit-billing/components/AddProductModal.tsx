"use client";

import React, { useState } from "react";
import { X, Box, Info } from "lucide-react";
import { ProductRecord } from "@/types/billingCommerce";

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: ProductRecord) => void;
}

export default function AddProductModal({
  isOpen,
  onClose,
  onSave,
}: AddProductModalProps) {
  const [hasVariants, setHasVariants] = useState(false);
  const [trackInventory, setTrackInventory] = useState(true);
  const [productType, setProductType] = useState("Product");
  const [category, setCategory] = useState("Accessories");
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState("Peices");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newProd: ProductRecord = {
      id: `prod-${Date.now()}`,
      name: name.trim(),
      linkedItems: 0,
      sku: sku.trim() || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
      category,
      unit,
      price: Number(price) || 0,
      inventoryTracked: trackInventory,
      stockQuantity: trackInventory ? 50 : 0,
    };

    onSave(newProd);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white rounded-[4px] shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col border border-[#cbd5e1] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#e2e8f0] bg-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-[#2563eb]" />
            <h3 className="font-bold text-[14px] text-[#0f172a]">
              Add Product
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#64748b] hover:text-[#0f172a]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-[12px]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 Cols: Form */}
            <div className="lg:col-span-8 space-y-4">
              {/* Variant Checkbox */}
              <div className="p-3 border border-dashed border-[#cbd5e1] rounded-[4px] flex items-center gap-2">
                <input
                  type="checkbox"
                  id="variant"
                  checked={hasVariants}
                  onChange={(e) => setHasVariants(e.target.checked)}
                  className="rounded text-[#2563eb] focus:ring-[#2563eb]"
                />
                <label htmlFor="variant" className="text-[#334155] font-medium cursor-pointer">
                  This product will have a variant(s)
                </label>
              </div>

              {/* Track Inventory Toggle */}
              <div className="p-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-[4px] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#0f172a]">Track Inventory</div>
                  <div className="text-[11px] text-[#64748b]">
                    Enable inventory tracking for this product across warehouses
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackInventory(!trackInventory)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                    trackInventory ? "bg-[#2563eb]" : "bg-[#cbd5e1]"
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      trackInventory ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Type & Category */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#475569] mb-1">
                    Type
                  </label>
                  <select
                    value={productType}
                    onChange={(e) => setProductType(e.target.value)}
                    className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
                  >
                    <option value="Product">Product</option>
                    <option value="Service">Service</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#475569] mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
                  >
                    <option value="Accessories">Accessories</option>
                    <option value="Bags">Bags</option>
                    <option value="Hardware">Hardware</option>
                    <option value="Enterprise Suite">Enterprise Suite</option>
                    <option value="Enterprise Solutions">Enterprise Solutions</option>
                  </select>
                </div>
              </div>

              {/* Product Name & SKU */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#475569] mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Write name here"
                    className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] focus:outline-none focus:border-[#2563eb]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#475569] mb-1">
                    SKU/CODE *
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Write SKU/code here"
                    className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] font-mono focus:outline-none focus:border-[#2563eb]"
                  />
                </div>
              </div>

              {/* Unit & Default Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#475569] mb-1">
                    Unit *
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
                  >
                    <option value="Peices">Peices</option>
                    <option value="Box">Box</option>
                    <option value="Square Feet">Square Feet</option>
                    <option value="Project">Project</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#475569] mb-1">
                    Default Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="Mention default price"
                    className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] focus:outline-none focus:border-[#2563eb]"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block font-medium text-[#475569] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the product..."
                  className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] focus:outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>

            {/* Right 4 Cols: Tips Card matching screenshot */}
            <div className="lg:col-span-4 bg-[#fefce8] border border-[#fef08a] rounded-[4px] p-4 text-[#854d0e] space-y-2 h-fit">
              <div className="flex items-center gap-1.5 font-bold text-[13px]">
                <Info className="w-4 h-4 text-amber-600" />
                Tips
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-[11px] leading-relaxed">
                <li>Category used in filters & reports</li>
                <li>Unit shown per line items on orders</li>
                <li>Price can be overridden per orders</li>
                <li>The variant option can only be selected during product creation and cannot be modified afterwards</li>
                <li>Product weight is used for shipment calculations and is sent to shipping provider</li>
                <li>Product Type cannot be changed once the product has been created</li>
              </ul>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[#e2e8f0] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[#cbd5e1] text-[#475569] rounded-[4px] font-medium hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-[4px] font-semibold transition-colors"
            >
              Save Product
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
