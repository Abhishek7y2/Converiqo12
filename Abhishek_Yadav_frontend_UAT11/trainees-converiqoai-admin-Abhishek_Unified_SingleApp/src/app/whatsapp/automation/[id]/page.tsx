"use client";

import { use } from "react";
import { WhatsAppChatbotBuilderView } from "@/components/whatsapp/WhatsAppChatbotBuilderView";

export default function WhatsAppChatbotBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  return <WhatsAppChatbotBuilderView botId={resolvedParams.id} />;
}

