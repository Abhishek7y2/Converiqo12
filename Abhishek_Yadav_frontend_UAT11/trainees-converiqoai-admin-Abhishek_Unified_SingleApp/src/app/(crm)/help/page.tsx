"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  HelpCircle,
  Search,
  BookOpen,
  PhoneCall,
  Zap,
  CreditCard,
  Video,
  ChevronDown,
  ChevronUp,
  Headphones,
  ExternalLink,
  MessageSquare,
  FileQuestion,
  Mail,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";

interface FaqItem {
  question: string;
  answer: string;
  category: string;
}

const FAQ_LIST: FaqItem[] = [
  {
    category: "Getting Started",
    question: "How do I configure new sales agents and assign them to teams?",
    answer:
      "Navigate to Team Management via Settings or the Administration menu. Click 'Create Team', assign a Team Lead, and use User Management to invite new agents with specific RBAC permission roles (e.g., Telephony Agent, Sales Rep, Admin).",
  },
  {
    category: "Telephony",
    question: "How does the virtual DID routing and call recording system work?",
    answer:
      "Virtual DIDs are mapped via Tata Teleservices Smartflo trunks. Inbound calls are distributed across agents using Round Robin or Direct routing. All audio streams are synchronized, recorded in MP3 format, and scrubber-playable directly in the Call Logs module.",
  },
  {
    category: "Automations",
    question: "How can I trigger automated WhatsApp or Email follow-ups when a lead is created?",
    answer:
      "Open the Automation Flow Builder. Add a Trigger node for 'New Lead Created' with status criteria, then drag an Action node ('Send WhatsApp Template' or 'Send Email'). Connect the nodes with an optional delay timer and click 'Save Flow'.",
  },
  {
    category: "Logistics",
    question: "How do I generate GST-compliant invoices and track inventory?",
    answer:
      "In the Commerce & Billing module, select 'Invoices' and click 'Create New'. Choose customer contacts, add catalog line items with HSN codes and GST rates, then generate a PDF. Stock counts in the Inventory module will automatically adjust.",
  },
  {
    category: "Security",
    question: "Where can I manage granular feature permissions and role access?",
    answer:
      "Access Role Management in Settings. Select any standard role or create a custom role to toggle read, write, export, and delete permissions across individual modules like Leads, Finance, Call Logs, and System Settings.",
  },
];

export default function HelpSupportPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeCategory, setActiveCategory] = useState("All");

  const categories = ["All", "Getting Started", "Telephony", "Automations", "Logistics", "Security"];

  const filteredFaqs = FAQ_LIST.filter((faq) => {
    const matchCat = activeCategory === "All" || faq.category === activeCategory;
    const matchSearch =
      !searchQuery ||
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="w-full text-[#181818] dark:text-[#E7ECF1] pb-10">
      <CrmSectionTabs activeTab="Help" />

      <div className="max-w-[1400px] mx-auto px-3 sm:px-4 md:px-6 py-4 space-y-6">
        {/* Hero Banner with Search */}
        <div className="bg-gradient-to-r from-[#071A3B] to-[#137BFF] rounded-[4px] p-6 sm:p-8 text-white shadow-xs">
          <div className="max-w-3xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[4px] bg-white/15 text-[11px] font-semibold uppercase tracking-wider text-white">
              <HelpCircle className="w-3.5 h-3.5" />
              ORBIT Knowledge & Support
            </span>
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-white leading-tight">
              How can we help you today?
            </h1>
            <p className="text-[13px] text-white/80 leading-relaxed">
              Explore step-by-step guides, interactive video tutorials, troubleshooting FAQs, or submit a support ticket to our 24/7 technical team.
            </p>

            <div className="pt-2 relative max-w-xl">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles, guides, FAQs, error codes..."
                className="w-full pl-10 pr-4 py-2.5 bg-white text-gray-900 rounded-[4px] text-[13px] border-0 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          </div>
        </div>

        {/* 4 Quick Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              title: "Getting Started",
              desc: "Onboarding checklist, workspace configuration, user invitations & RBAC",
              icon: BookOpen,
              count: "14 articles",
              route: "/user-management",
            },
            {
              title: "Telephony & DIDs",
              desc: "Tata Teleservices SIP trunk, virtual numbers, call recordings & logs",
              icon: PhoneCall,
              count: "22 articles",
              route: "/call-logs",
            },
            {
              title: "Visual Automations",
              desc: "No-code workflow triggers, branch logic, WhatsApp & email notifications",
              icon: Zap,
              count: "18 articles",
              route: "/automation",
            },
            {
              title: "Billing & Commerce",
              desc: "Invoices, quotations, GST calculations, orders & warehouse inventory",
              icon: CreditCard,
              count: "26 articles",
              route: "/credit-billing",
            },
          ].map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.title}
                href={cat.route}
                className="bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] p-4 flex flex-col justify-between hover:border-[#137BFF] hover:shadow-xs transition-all group"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-[4px] bg-[#E8F2FF] dark:bg-[#137BFF]/20 text-[#137BFF] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-[13px] font-bold text-[#181818] dark:text-[#E7ECF1] group-hover:text-[#137BFF] transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-[12px] text-[#64748B] dark:text-gray-400 leading-snug">
                    {cat.desc}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#F1F5F9] dark:border-[#1E3050] mt-3 flex items-center justify-between text-[11px] text-[#137BFF] font-semibold">
                  <span>{cat.count}</span>
                  <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Video Guides Section */}
        <div className="bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-[4px] bg-[#E8F2FF] text-[#137BFF]">
                <Video className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[14px] font-bold text-[#181818] dark:text-[#E7ECF1]">
                  Featured Video Walkthroughs
                </h2>
                <p className="text-[11px] text-[#64748B] dark:text-gray-400">
                  Step-by-step masterclasses recorded by ORBIT Solutions Engineers
                </p>
              </div>
            </div>
            <span className="text-[11px] text-[#137BFF] font-semibold hover:underline cursor-pointer">
              View All 12 Videos →
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                title: "ORBIT CRM Foundations (2026 Edition)",
                duration: "8 mins",
                tag: "Essential",
                summary: "Complete overview of Navigation rail, Lead pipeline, Custom M-Views, and Quick Filters.",
              },
              {
                title: "Configuring Tata Teleservices Smartflo Trunks",
                duration: "6 mins",
                tag: "Telephony",
                summary: "How to bind virtual DIDs, configure Round-Robin hunt groups, and enable MP3 call recordings.",
              },
              {
                title: "Building Multi-Step Lead Routing Automations",
                duration: "11 mins",
                tag: "Workflows",
                summary: "Connecting WhatsApp Cloud API nodes, scheduled time delays, and auto-assigning agents.",
              },
            ].map((v) => (
              <div
                key={v.title}
                className="border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] p-3 flex flex-col justify-between hover:border-[#137BFF] transition-all bg-[#F8FAFC] dark:bg-[#08111F]/50"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="px-2 py-0.5 rounded-[4px] bg-[#137BFF]/10 text-[#137BFF] font-semibold">
                      {v.tag}
                    </span>
                    <span className="text-[#64748B] dark:text-gray-400 font-mono text-[10px]">
                      {v.duration}
                    </span>
                  </div>
                  <h4 className="text-[12px] font-bold text-[#181818] dark:text-[#E7ECF1] line-clamp-1">
                    {v.title}
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-gray-400 line-clamp-2 leading-snug">
                    {v.summary}
                  </p>
                </div>
                <div className="pt-3 mt-2 flex items-center gap-1.5 text-[11px] font-bold text-[#137BFF]">
                  <Video className="w-3.5 h-3.5" />
                  <span>Watch Video</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQs Accordion */}
        <div className="bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#1E3050] pb-3">
            <div className="flex items-center gap-2">
              <FileQuestion className="w-4 h-4 text-[#137BFF]" />
              <h2 className="text-[14px] font-bold text-[#181818] dark:text-[#E7ECF1]">
                Frequently Asked Questions
              </h2>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold transition-all ${
                    activeCategory === cat
                      ? "bg-[#137BFF] text-white"
                      : "text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E3050]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3050]">
            {filteredFaqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={faq.question} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full flex items-center justify-between text-left gap-3 focus:outline-none"
                  >
                    <span className="text-[13px] font-semibold text-[#181818] dark:text-[#E7ECF1]">
                      {faq.question}
                    </span>
                    <span className="text-[#64748B] shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="mt-2 text-[12px] text-[#475569] dark:text-gray-300 leading-relaxed bg-[#F8FAFC] dark:bg-[#08111F]/40 p-3 rounded-[4px] border border-[#E2E8F0] dark:border-[#1E3050]">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 24/7 Dedicated Support Banner */}
        <div className="bg-[#F8FAFC] dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#137BFF]/10 text-[#137BFF] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#181818] dark:text-[#E7ECF1]">
                Still have questions or facing technical issues?
              </h3>
              <p className="text-[12px] text-[#64748B] dark:text-gray-400">
                Our support team is available 24/7 with a 15-minute SLA on high-priority tickets.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/helpdesk"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#137BFF] hover:bg-[#0F6BE6] text-white text-[12px] font-semibold rounded-[4px] shadow-2xs transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Open Helpdesk Ticket
            </Link>
          </div>
        </div>

        {/* Footer brand notice */}
        <div className="text-center text-[11px] text-[#94A3B8] py-2">
          © 2026 ORBIT Enterprise CRM. Powered by Makunai Global. All Rights Reserved.
        </div>
      </div>
    </div>
  );
}
