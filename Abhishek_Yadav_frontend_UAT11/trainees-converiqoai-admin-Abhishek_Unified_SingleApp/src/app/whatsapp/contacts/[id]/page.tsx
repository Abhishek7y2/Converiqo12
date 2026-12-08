"use client";

import { use } from "react";
import { WhatsAppContactDetailsView } from "@/components/whatsapp/WhatsAppContactDetailsView";

export default function WhatsAppContactDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  return <WhatsAppContactDetailsView contactId={resolvedParams.id} />;
}

