"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import apiClient from "@/services/api/api-client";
import EmailTemplateHeader from "./components/EmailTemplateHeader";
import TemplateInfoCard from "./components/TemplateInfoCard";
import PlaceholdersSection from "./components/PlaceholdersSection";
import EmailPreviewPanel from "./components/EmailPreviewPanel";
import EmailCodeEditor from "./components/EmailCodeEditor";
import {
  INITIAL_EMAIL_TEMPLATES,
  DEFAULT_CREATE_HTML,
  DEFAULT_UPDATE_HTML,
  EmailTemplateRecord,
  PlaceholderMapping,
} from "../email-configuration/data/templatesData";

function CreateEmailTemplateContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const templateId = searchParams.get("id");
  const queryMode = searchParams.get("mode");

  // Determine initial mode
  const initialMode =
    templateId || queryMode === "update" || queryMode === "edit"
      ? "update"
      : "create";

  const [mode, setMode] = useState<"create" | "update">(initialMode);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Form Fields
  const [name, setName] = useState(
    initialMode === "update" ? "Intrested Lead" : "Prashant Abhishek"
  );
  const [subject, setSubject] = useState(
    initialMode === "update" ? "intrested Lead template 1" : "Prashant Abhishek"
  );
  const [entityType, setEntityType] = useState<"Lead" | "Workflow" | "Contact" | "Organization">(
    initialMode === "update" ? "Lead" : "Workflow"
  );
  const [htmlCode, setHtmlCode] = useState(
    initialMode === "update" ? DEFAULT_UPDATE_HTML : DEFAULT_CREATE_HTML
  );
  const [placeholders, setPlaceholders] = useState<PlaceholderMapping[]>([
    {
      id: "1",
      code: "{{1}}",
      entityType: "Lead",
      section: "Personal Details",
      field: "name",
    },
  ]);

  const [savedTemplates, setSavedTemplates] = useState<EmailTemplateRecord[]>(INITIAL_EMAIL_TEMPLATES);

  // Load existing templates from backend config store
  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/email_templates")
      .then((res) => {
        const list = res.data?.data?.templates || res.data?.data;
        if (!mounted || !Array.isArray(list)) return;
        setSavedTemplates(list);
        if (templateId) {
          const found =
            list.find((t: EmailTemplateRecord) => t.id === templateId) ||
            INITIAL_EMAIL_TEMPLATES.find((t) => t.id === templateId);
          if (found) {
            setMode("update");
            setName(found.name);
            setSubject(found.subject);
            setEntityType(found.entityType);
            setHtmlCode(found.htmlCode || DEFAULT_UPDATE_HTML);
            if (found.placeholders && found.placeholders.length > 0) {
              setPlaceholders(found.placeholders);
            }
          }
        }
      })
      .catch(() => {
        if (templateId) {
          const found = INITIAL_EMAIL_TEMPLATES.find((t) => t.id === templateId);
          if (found && mounted) {
            setMode("update");
            setName(found.name);
            setSubject(found.subject);
            setEntityType(found.entityType);
            setHtmlCode(found.htmlCode || DEFAULT_UPDATE_HTML);
            if (found.placeholders && found.placeholders.length > 0) {
              setPlaceholders(found.placeholders);
            }
          }
        }
      });
    return () => {
      mounted = false;
    };
  }, [templateId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggleMode = (newMode: "create" | "update") => {
    setMode(newMode);
    setErrors({});
    if (newMode === "create") {
      setName("Prashant Abhishek");
      setSubject("Prashant Abhishek");
      setEntityType("Workflow");
      setHtmlCode(DEFAULT_CREATE_HTML);
    } else {
      setName("Intrested Lead");
      setSubject("intrested Lead template 1");
      setEntityType("Lead");
      setHtmlCode(DEFAULT_UPDATE_HTML);
      setPlaceholders([
        {
          id: "1",
          code: "{{1}}",
          entityType: "Lead",
          section: "Personal Details",
          field: "name",
        },
      ]);
    }
  };

  const handleSave = async () => {
    const errs: { [key: string]: string } = {};
    if (!name.trim()) errs.name = "Template Name is required";
    if (!subject.trim()) errs.subject = "Subject is required";

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      showToast("Please fill in all required fields.");
      return;
    }

    setErrors({});
    setIsSaving(true);

    try {
      const id = templateId || `tpl-${Date.now()}`;
      const record: EmailTemplateRecord = {
        id,
        name: name.trim(),
        subject: subject.trim(),
        entityType,
        htmlCode,
        placeholders: mode === "update" ? placeholders : [],
      } as EmailTemplateRecord;

      const nextList = savedTemplates.some((t) => t.id === id)
        ? savedTemplates.map((t) => (t.id === id ? { ...t, ...record } : t))
        : [record, ...savedTemplates];

      await apiClient.put("/api/v1/admin/config/email_templates", {
        templates: nextList,
      });
      setSavedTemplates(nextList);
      showToast(
        mode === "update"
          ? `Template "${name}" updated successfully.`
          : `Template "${name}" created successfully.`
      );
    } catch (err: any) {
      showToast(err?.response?.data?.message || "Failed to save email template.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 animate-in fade-in">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[4px] shadow-lg text-xs font-semibold bg-gray-900 text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* 1. Header with Back button and Primary Action Button */}
      <EmailTemplateHeader
        mode={mode}
        onSave={handleSave}
        isSaving={isSaving}
        onToggleMode={handleToggleMode}
      />

      {/* 2. Template Info Card (3 columns) */}
      <TemplateInfoCard
        name={name}
        setName={setName}
        subject={subject}
        setSubject={setSubject}
        entityType={entityType}
        setEntityType={(v) =>
          setEntityType(v as "Lead" | "Workflow" | "Contact" | "Organization")
        }
        errors={errors}
      />

      {/* 3. Placeholders Section (conditionally displayed in Update mode) */}
      {mode === "update" && (
        <PlaceholdersSection
          placeholders={placeholders}
          onChange={setPlaceholders}
          entityType={entityType}
        />
      )}

      {/* 4. Lower Split Panels: Preview (Left) and Edit Code (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left Column: Preview */}
        <div className="h-full">
          <EmailPreviewPanel
            htmlCode={htmlCode}
            placeholders={mode === "update" ? placeholders : []}
          />
        </div>

        {/* Right Column: Edit Code */}
        <div className="h-full">
          <EmailCodeEditor value={htmlCode} onChange={setHtmlCode} />
        </div>
      </div>

      {/* Footer matching Screenshot */}
      <div className="pt-6 text-center text-xs text-gray-400">
        © 2026{" "}
        <span className="text-[#137BFF] font-medium">
          Converiqo. Powered by ORBIT Enterprise Technologies.
        </span>{" "}
        All Rights Reserved
      </div>
    </div>
  );
}

export default function CreateEmailTemplatePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-gray-500">
          Loading Email Template...
        </div>
      }
    >
      <CreateEmailTemplateContent />
    </Suspense>
  );
}
