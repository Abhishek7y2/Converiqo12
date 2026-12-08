"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import financeService, { ProductItem as ApiProductItem } from "@/services/financeService";
import {
  Package,
  Plus,
  Search,
  ArrowUpDown,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  Bell,
  Users,
  X,
  IndianRupee,
  Layers,
  Image as ImageIcon,
  MoreVertical,
  Calendar,
  Lightbulb,
  Tag,
  Boxes,
  MinusCircle,
} from "lucide-react";

interface ProductItem {
  id: string;
  name: string;
  linkedItems: number;
  sku: string;
  category: string;
  unit: string;
  price: string;
  inventoryTracked: boolean;
}

const INITIAL_PRODUCTS: ProductItem[] = [
  {
    id: "prod-01",
    name: "enterprise-cloud-suite",
    linkedItems: 0,
    sku: "rtyuiuyeedrtyu",
    category: "Enterprise Solutions",
    unit: "Square Feet",
    price: "₹99,09,808",
    inventoryTracked: true,
  },
  {
    id: "prod-02",
    name: "Necklace",
    linkedItems: 0,
    sku: "GP1107",
    category: "Accessories",
    unit: "Box",
    price: "₹500",
    inventoryTracked: false,
  },
  {
    id: "prod-03",
    name: "Yoga Mat",
    linkedItems: 0,
    sku: "YM01",
    category: "Accessories",
    unit: "Peices",
    price: "₹800",
    inventoryTracked: true,
  },
  {
    id: "prod-04",
    name: "ytryt",
    linkedItems: 2,
    sku: "fgf6767",
    category: "Accessories",
    unit: "Box",
    price: "₹677",
    inventoryTracked: true,
  },
  {
    id: "prod-05",
    name: "Skybags",
    linkedItems: 0,
    sku: "SKB",
    category: "Bags",
    unit: "Peices",
    price: "₹900",
    inventoryTracked: true,
  },
  {
    id: "prod-06",
    name: "Health Insurance",
    linkedItems: 0,
    sku: "7821368",
    category: "-",
    unit: "Project",
    price: "₹10,000",
    inventoryTracked: false,
  },
];

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // New product form inputs
  const [newName, setNewName] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newCategory, setNewCategory] = useState("Enterprise Solutions");
  const [newUnit, setNewUnit] = useState("Piece");
  const [newPrice, setNewPrice] = useState("1000");
  const [newInventoryTracked, setNewInventoryTracked] = useState(true);

  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState("Category");
  const [selectedInventoryTracked, setSelectedInventoryTracked] = useState("Inventory Tracked");
  const [selectedType, setSelectedType] = useState("Type");
  const [selectedPrice, setSelectedPrice] = useState("Price");
  const [selectedDateFilter, setSelectedDateFilter] = useState("Date Filters");

  const [sortOrder, setSortOrder] = useState<"newest" | "name">("newest");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("Category");
    setSelectedInventoryTracked("Inventory Tracked");
    setSelectedType("Type");
    setSelectedPrice("Price");
    setSelectedDateFilter("Date Filters");
  };

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsPermissionDenied(false);
    try {
      const res = await financeService.getProducts({ page: currentPage, limit: pageSize });
      if (res && res.items) {
        const mapped: ProductItem[] = res.items.map((item) => ({
          id: item.id,
          name: item.name,
          linkedItems: 0,
          sku: item.sku,
          category: item.category || 'General',
          unit: item.unit || 'Piece',
          price: typeof item.price === 'number' ? `₹${item.price.toLocaleString('en-IN')}` : `₹${item.price}`,
          inventoryTracked: item.inventoryTracked,
        }));
        setProducts(mapped);
        setTotalCount(res.total ?? mapped.length);
      }
    } catch (err: any) {
      setProducts([]);
      setTotalCount(0);
      if (err?.response?.status === 403) {
        setIsPermissionDenied(true);
        setErrorMessage("Permission denied: You do not have permissions to view products.");
      } else {
        setErrorMessage(err?.response?.data?.message || err?.message || "Failed to load products from server. Please retry.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSku.trim()) {
      showToast("Please enter product name and SKU");
      return;
    }
    setIsSubmitting(true);
    try {
      await financeService.createProduct({
        name: newName.trim(),
        sku: newSku.trim(),
        category: newCategory,
        unit: newUnit,
        price: Number(newPrice) || 0,
        inventoryTracked: newInventoryTracked,
      });
      showToast("Product created successfully!");
      setIsCreateModalOpen(false);
      setNewName("");
      setNewSku("");
      fetchProducts();
    } catch (err: any) {
      if (err?.response?.status === 409) {
        showToast(`Conflict: SKU "${newSku}" already exists.`);
      } else if (err?.response?.status === 403) {
        showToast("Forbidden: Insufficient permissions to create products.");
      } else {
        showToast(err?.message || "Failed to create product");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery]);

  return (
    <div className="w-full text-[#1e293b] dark:text-[#E7ECF1] select-none space-y-4 pb-12">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2 rounded-[4px] shadow-lg text-xs font-semibold bg-[#071A3B] text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Top Header Bar matching Screenshot */}
      <div className="flex items-center justify-end gap-2 text-xs">
        {/* Status Pill: ● Active ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStatusDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] transition-colors font-medium"
          >
            <span className={`w-2 h-2 rounded-full ${activeStatus === "Active" ? "bg-emerald-500" : activeStatus === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
            <span>{activeStatus}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
          {showStatusDropdown && (
            <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
              {(["Active", "Away", "In Call", "Offline"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setActiveStatus(st);
                    setShowStatusDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs flex items-center gap-2"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${st === "Active" ? "bg-emerald-500" : st === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Team Pill: 👤 Enterprise Inbound ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTeamDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] transition-colors font-medium"
          >
            <Users className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedTeam}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>

        {/* Notification Bell with Badge */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((prev) => !prev)}
            aria-label="Notifications"
            className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1]"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
              1
            </span>
          </button>
        </div>

        {/* Campaign Pill: 📁 Career Counse... ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCampaignDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] transition-colors font-medium"
          >
            <span>{selectedCampaign}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* 5 Top Metric Cards matching Screenshot 100% */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Total Product */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#BFDBFE] dark:border-blue-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Total Product</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E8F0FE] flex items-center justify-center text-[#1A73E8] mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">38</div>
        </div>

        {/* Card 2: Active Stock */}
        <div className="bg-[#FAFDFB] dark:bg-[#0E1C33] border border-[#A7F3D0] dark:border-emerald-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Active Stock</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E6F4EA] flex items-center justify-center text-[#1E7E34] mx-auto">
            <Lightbulb className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">38</div>
        </div>

        {/* Card 3: Inactive Stock */}
        <div className="bg-[#FFFBFB] dark:bg-[#0E1C33] border border-[#FECDD3] dark:border-rose-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Inactive Stock</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FCE8E6] flex items-center justify-center text-[#D93025] mx-auto">
            <MinusCircle className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">0</div>
        </div>

        {/* Card 4: Stock Tracked */}
        <div className="bg-[#FFFDF7] dark:bg-[#0E1C33] border border-[#FEF3C7] dark:border-amber-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Stock Tracked</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF7E0] flex items-center justify-center text-[#B06000] mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">32</div>
        </div>

        {/* Card 5: No Tracking */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#CBD5E1] dark:border-gray-700 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">No Tracking</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E2E8F0] flex items-center justify-center text-gray-600 mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">6</div>
        </div>
      </div>

      {/* Row 1: Search Input & Sort By / Refresh */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input with Name | Search by Name and Blue Border */}
        <div className="flex items-center border border-[#137BFF] rounded-[4px] bg-white dark:bg-[#0E1C33] h-9 px-3 w-80 shadow-2xs">
          <span className="text-xs font-medium text-[#137BFF] pr-2.5 mr-2.5 border-r border-gray-200 dark:border-gray-700">
            Name
          </span>
          <input
            type="text"
            placeholder="Search by Name"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
        </div>

        {/* Right utility buttons: ↑↓ Sort By, 🔄 Refresh */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((p) => !p)}
              className="h-9 px-3.5 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] text-xs font-medium text-gray-700 dark:text-gray-200 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1]"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
              <span>Sort By</span>
            </button>
            {showSortDropdown && (
              <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder("newest");
                    setShowSortDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs"
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder("name");
                    setShowSortDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs"
                >
                  Name
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleClearFilters}
            className="w-9 h-9 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] flex items-center justify-center text-gray-500 hover:text-gray-800"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4 text-[#137BFF]" />
          </button>
        </div>
      </div>

      {/* Row 2: Filter Chips & New Product + */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Category */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <Boxes className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedCategory}</span>
          </div>

          {/* Inventory Tracked */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <Package className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedInventoryTracked}</span>
          </div>

          {/* Type */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <Tag className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedType}</span>
          </div>

          {/* Price */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <IndianRupee className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedPrice}</span>
          </div>

          {/* Date Filters */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <span>{selectedDateFilter}</span>
          </div>

          {/* Clear Button */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="h-8 px-3 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <span>Clear</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Action Icons & New Product + */}
        <div className="flex items-center gap-2">
          {/* Column Visibility / Density Widget */}
          <div className="flex items-center border border-gray-300 dark:border-[#22365A] rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] h-8">
            <button
              type="button"
              className="px-2 h-full flex items-center justify-center text-gray-500 hover:text-gray-800 border-r border-gray-200 dark:border-[#22365A]"
              title="Column Visibility"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#137BFF]" />
            </button>
            <button
              type="button"
              className="px-2 h-full flex items-center justify-center text-white bg-[#137BFF] hover:bg-[#0B5FD3]"
              title="Reset View"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* New Product + Button */}
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-xs transition-colors shrink-0"
          >
            <span>New Product</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Error or Permission Denied Alert */}
      {errorMessage && (
        <div className={`p-3 rounded text-xs flex items-center justify-between ${isPermissionDenied ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
          <span>{errorMessage}</span>
          <button type="button" onClick={fetchProducts} className="underline font-semibold ml-2">Retry</button>
        </div>
      )}

      {/* Table matching Products Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center text-gray-500 text-xs">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
            <span>Loading live catalog products...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-12 text-center text-gray-500 text-xs">
            <p className="font-semibold text-sm text-gray-700 dark:text-gray-300">No products found</p>
            <p className="mt-1">Try clearing filters or click &quot;New Product&quot; to add one.</p>
            <button type="button" onClick={() => setIsCreateModalOpen(true)} className="mt-3 px-3 py-1.5 rounded bg-blue-600 text-white font-medium text-xs">
              + Add First Product
            </button>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#FAFBFD] dark:bg-[#13243F] border-b border-gray-200 dark:border-[#22365A]">
              <tr className="h-10 text-[#137BFF] font-semibold text-xs">
                <th className="px-4 py-2 w-10"></th>
                <th className="px-4 py-2">Product Name</th>
                <th className="px-4 py-2">Linked items</th>
                <th className="px-4 py-2">SKU</th>
                <th className="px-4 py-2">Category</th>
                <th className="px-4 py-2">Unit</th>
                <th className="px-4 py-2">Price</th>
                <th className="px-4 py-2">Inventory</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p, index) => {
                const isEven = index % 2 === 1;
                return (
                  <tr
                    key={p.id}
                    className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                      isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                    }`}
                  >
                    {/* Picture Icon */}
                    <td className="px-4 py-2">
                      <div className="w-8 h-8 rounded-[4px] border border-blue-200 dark:border-blue-900 bg-blue-50/50 flex items-center justify-center text-[#137BFF]">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                    </td>

                    {/* Product Name (blue link) */}
                    <td className="px-4 py-2">
                      <Link href={`#`} className="text-[#137BFF] hover:underline font-semibold text-[13px]">
                        {p.name}
                      </Link>
                    </td>

                    {/* Linked items */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300 tabular-nums">
                      {p.linkedItems}
                    </td>

                    {/* SKU */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.sku}
                    </td>

                    {/* Category */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.category}
                    </td>

                    {/* Unit */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.unit}
                    </td>

                    {/* Price */}
                    <td className="px-4 py-2 text-gray-800 dark:text-gray-100 font-medium">
                      {p.price}
                    </td>

                    {/* Inventory Tracked Badge */}
                    <td className="px-4 py-2">
                      {p.inventoryTracked ? (
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E6F4EA] text-[#1E7E34] text-xs font-semibold">
                          Tracked
                        </span>
                      ) : (
                        <span className="text-gray-500 dark:text-gray-400 text-xs">
                          Not Tracked
                        </span>
                      )}
                    </td>

                    {/* Actions ⋮ */}
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => showToast(`Options for ${p.name}`)}
                        className="p-1 rounded text-gray-400 hover:text-gray-700"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-gray-600 dark:text-gray-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span>Items per page</span>
            <div className="relative">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2.5 pr-6 bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-gray-700 rounded-[4px] text-xs appearance-none outline-none font-medium cursor-pointer"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
            </div>
          </div>
          <span>Count: {totalCount}</span>
        </div>

        {/* Circular Pagination Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#13243F] disabled:opacity-30 disabled:pointer-events-none"
          >
            ‹
          </button>
          {Array.from({ length: Math.min(5, Math.max(1, Math.ceil(totalCount / pageSize))) }).map((_, i) => {
            const pageNum = i + 1;
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors ${
                  currentPage === pageNum
                    ? "bg-[#137BFF] text-white"
                    : "border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
                }`}
              >
                {pageNum}
              </button>
            );
          })}
          <button
            type="button"
            disabled={currentPage >= Math.max(1, Math.ceil(totalCount / pageSize))}
            onClick={() => setCurrentPage((p) => Math.min(Math.ceil(totalCount / pageSize), p + 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#13243F] disabled:opacity-30 disabled:pointer-events-none"
          >
            ›
          </button>
        </div>
      </div>

      {/* Create Product Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-[100000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[8px] shadow-2xl max-w-md w-full p-6 text-xs text-gray-800 dark:text-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-[#22365A]">
              <h3 className="font-semibold text-sm text-[#137BFF]">Create New Product</h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateProduct} className="space-y-4 pt-4">
              <div>
                <label className="block font-medium mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Cloud Subscription Pro"
                  className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="e.g. SKU-PROD-01"
                    className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Unit</label>
                  <input
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="invTracked"
                  checked={newInventoryTracked}
                  onChange={(e) => setNewInventoryTracked(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="invTracked" className="font-medium cursor-pointer">
                  Track Inventory for this product
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-[#22365A]">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-medium disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmitting && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Save Product</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer Watermark */}
      <footer className="pt-8 pb-4 text-center text-xs text-gray-500 dark:text-gray-400 select-none">
        <p className="font-normal">
          © 2026 <span className="font-semibold text-[#137BFF]">Maglo</span>. Powered by{" "}
          <span className="font-semibold text-[#137BFF]">Converiqo Enterprise</span>.
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">All Rights Reserved</p>
      </footer>
    </div>
  );
}
