"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Paperclip, Plus, Info } from "lucide-react";

export default function AddProductPage() {
  const router = useRouter();

  const [hasVariants, setHasVariants] = useState(false);
  const [trackInventory, setTrackInventory] = useState(true);

  const [type, setType] = useState("Product");
  const [category, setCategory] = useState("");
  const [productName, setProductName] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState("");
  const [defaultPrice, setDefaultPrice] = useState("");
  const [weight, setWeight] = useState("0.00");
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [description, setDescription] = useState("");
  const [attributes, setAttributes] = useState<{ key: string; value: string }[]>([]);

  const handleAddAttribute = () => {
    setAttributes([...attributes, { key: "Attribute", value: "Value" }]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/product-management");
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top action bar */}
      <div className="px-6 py-3 border-b border-gray-100 bg-white flex items-center justify-between">
        <Link
          href="/product-management"
          className="inline-flex items-center gap-1 text-xs text-[#137BFF] font-medium hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>

        <button
          onClick={handleSave}
          className="px-5 py-1.5 bg-[#137BFF] hover:bg-blue-600 text-white rounded-lg text-xs font-semibold shadow-sm transition"
        >
          Save
        </button>
      </div>

      <div className="p-6 flex-1 max-w-7xl w-full mx-auto space-y-6">
        {/* Banner */}
        <div className="bg-[#EFF6FF] text-[#1E3A8A] px-5 py-3 rounded-lg font-semibold text-sm">
          Add Product
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main Form (2 cols) */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-5"
          >
            {/* Variant Option Box */}
            <div className="border border-dashed border-gray-300 rounded-lg p-3 bg-gray-50/50 flex items-center gap-3">
              <input
                type="checkbox"
                id="variants-checkbox"
                checked={hasVariants}
                onChange={(e) => setHasVariants(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <label
                htmlFor="variants-checkbox"
                className="text-xs text-gray-700 cursor-pointer select-none font-medium"
              >
                This product will have a variant(s)
              </label>
            </div>

            {/* Track Inventory Box */}
            <div className="border border-gray-200 rounded-lg p-3 bg-white flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-gray-800">
                  Track Inventory
                </div>
                <div className="text-[11px] text-gray-400">
                  Enable inventory tracking for this product
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrackInventory(!trackInventory)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                  trackInventory ? "bg-[#137BFF]" : "bg-gray-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out mt-0.5 ${
                    trackInventory ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            {/* Form Fields Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white focus:border-blue-500"
                >
                  <option value="Product">Product</option>
                  <option value="Service">Service</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Category<span className="text-red-500">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white focus:border-blue-500 text-gray-700"
                >
                  <option value="">Select category</option>
                  <option value="Enterprise Solutions">Enterprise Solutions</option>
                  <option value="electronics">electronics</option>
                  <option value="apparel">apparel</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-0.5">
                  Product Name<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Write name here"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-gray-400">
                  Shown on orders, invoices and inventory
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-0.5">
                  SKU/CODE<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Write SKU/code here"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-gray-400">
                  Enter a unique SKU/code
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Unit <span className="text-red-500">*</span>
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white focus:border-blue-500 text-gray-700"
                >
                  <option value="">Select unit</option>
                  <option value="Square Feet">Square Feet</option>
                  <option value="Piece">Piece</option>
                  <option value="Box">Box</option>
                  <option value="Kg">Kg</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Default Price<span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  placeholder="Mention default price"
                  value={defaultPrice}
                  onChange={(e) => setDefaultPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Weight<span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500 pr-8"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-gray-400">
                    g
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Length (In cm)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 10"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Width (In cm)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 10"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Height (In cm)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 10"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Upload Area */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Product Thumbnail Image
              </label>
              <div className="border border-dashed border-gray-300 rounded-lg p-4 bg-gray-50/50 flex items-center justify-between cursor-pointer hover:bg-gray-50">
                <span className="text-xs text-gray-400">Upload image here</span>
                <Paperclip className="w-4 h-4 text-blue-500" />
              </div>
              <span className="text-[10px] text-gray-400 mt-1 block">
                Image can be 10 MB only
              </span>
            </div>

            {/* Additional Images */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Additional Product Images
              </label>
              <div className="w-24 h-24 border border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 text-gray-400 text-center p-2">
                <Plus className="w-4 h-4 text-gray-400 mb-1" />
                <span className="text-[10px]">Add more images</span>
              </div>
            </div>

            {/* Add Attribute Button */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddAttribute}
                className="px-4 py-1.5 bg-[#137BFF] hover:bg-blue-600 text-white rounded-lg text-xs font-medium shadow-sm transition"
              >
                + Add Attribute
              </button>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                placeholder="Describe the product..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500 resize-none"
              />
            </div>
          </form>

          {/* Right Column: Tips Card */}
          <div className="bg-[#FEF9C3] border border-[#FDE047] rounded-xl p-5 shadow-sm text-xs space-y-3">
            <div className="flex items-center gap-1.5 font-bold text-amber-900 text-sm">
              <Info className="w-4 h-4 text-amber-700" />
              <span>Tips</span>
            </div>

            <ul className="list-disc pl-4 space-y-2 text-amber-900 leading-relaxed">
              <li>Category used in filters & reports</li>
              <li>Unit shown per line items on orders</li>
              <li>Price can be overridden per orders</li>
              <li>
                The variant option can only be selected during product creation
                and cannot be modified afterwards
              </li>
              <li>
                Product weight is used for shipment calculations and is sent to
                the shipping provider
              </li>
              <li>
                Product Type cannot be changed once the product has been created
              </li>
            </ul>
          </div>
        </div>

        {/* Watermark Footer */}
        <div className="pt-8 text-center text-xs text-gray-400">
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>{" "}
          All Rights Reserved
        </div>
      </div>
    </div>
  );
}
