"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ChevronLeft,
  Pencil,
  ThumbsUp,
  Link as LinkIcon,
} from "lucide-react";

export default function ProductDetailPage() {
  const params = useParams();
  const productId = (params?.id as string) || "298";

  const [isEditing, setIsEditing] = useState(false);

  // Form values matching screenshot 298
  const [type, setType] = useState("Product");
  const [category, setCategory] = useState("Enterprise Solutions");
  const [productName, setProductName] = useState("enterprise-cloud-suite");
  const [sku, setSku] = useState("rtyuiyeedrtyu");
  const [unit, setUnit] = useState("Square Feet");
  const [defaultPrice, setDefaultPrice] = useState("9909808");
  const [weight, setWeight] = useState("456789");
  const [length, setLength] = useState("7890");
  const [width, setWidth] = useState("7890");
  const [height, setHeight] = useState("6789");
  const [description, setDescription] = useState("exrctyuijm");

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top back action */}
      <div className="px-6 py-3 border-b border-gray-100 bg-white">
        <Link
          href="/product-management"
          className="inline-flex items-center gap-1 text-xs text-[#137BFF] font-medium hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>
      </div>

      <div className="p-6 flex-1 max-w-7xl w-full mx-auto space-y-6">
        {/* Main Product Card */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          {/* Header Banner */}
          <div className="bg-[#EFF6FF] px-6 py-3 flex items-center justify-between border-b border-blue-100">
            <h2 className="text-sm font-semibold text-[#1E3A8A]">
              Product Details
            </h2>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="text-blue-600 hover:text-blue-800 p-1"
              title="Edit product"
            >
              <Pencil className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Type
                </label>
                <select
                  disabled={!isEditing}
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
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
                  disabled={!isEditing}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
                >
                  <option value="Enterprise Solutions">Enterprise Solutions</option>
                  <option value="electronics">electronics</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-0.5">
                  Product Name<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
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
                  disabled={!isEditing}
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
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
                  disabled={!isEditing}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
                >
                  <option value="Square Feet">Square Feet</option>
                  <option value="Piece">Piece</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Default Price<span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={defaultPrice}
                  onChange={(e) => setDefaultPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Weight<span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800 pr-8"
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
                  disabled={!isEditing}
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Width (In cm)
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Height (In cm)
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white disabled:bg-gray-50 text-gray-800"
                />
              </div>
            </div>

            {/* Attributes */}
            <div>
              <div className="text-xs font-medium text-gray-700 mb-1.5">
                Attributes
              </div>
              <div className="inline-block px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium border border-blue-100">
                blluuee: tdiy
              </div>
            </div>

            {/* Description */}
            <div>
              <div className="text-xs font-medium text-gray-700 mb-1.5">
                Description
              </div>
              <div className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs bg-gray-50 text-gray-800 min-h-[60px]">
                {description}
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Products Card */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="bg-[#EFF6FF] px-6 py-3 flex items-center justify-between border-b border-blue-100">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
              <ThumbsUp className="w-4 h-4 text-blue-600" />
              <span>Recommended products (0)</span>
            </div>
            <button className="text-blue-600 hover:text-blue-800 p-1">
              <Pencil className="w-4 h-4" />
            </button>
          </div>

          <div className="p-8 text-center space-y-1">
            <p className="text-xs text-gray-700 font-medium">
              There are no recommended products
            </p>
            <p className="text-[11px] text-gray-400">
              Suggested as an upsell when this product is added to an order.
            </p>
          </div>
        </div>

        {/* Required Products Card */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="bg-[#EFF6FF] px-6 py-3 flex items-center justify-between border-b border-blue-100">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
              <LinkIcon className="w-4 h-4 text-blue-600" />
              <span>Required products (0)</span>
            </div>
            <button className="text-blue-600 hover:text-blue-800 p-1">
              <Pencil className="w-4 h-4" />
            </button>
          </div>

          <div className="p-8 text-center space-y-1">
            <p className="text-xs text-gray-700 font-medium">
              There are no required products
            </p>
            <p className="text-[11px] text-gray-400">
              Must be in stock and added together with this product.
            </p>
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
