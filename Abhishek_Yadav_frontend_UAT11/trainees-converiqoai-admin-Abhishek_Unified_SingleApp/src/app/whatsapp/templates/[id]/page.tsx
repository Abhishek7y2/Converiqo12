"use client";

import { use } from "react";
import { WhatsAppTemplateBuilder } from "@/components/whatsapp/WhatsAppTemplateBuilder";

export default function WhatsAppTemplateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  return <WhatsAppTemplateBuilder templateId={resolvedParams.id} />;
}
