"use client";

import { use } from "react";
import { WhatsAppCampaignDetailsView } from "@/components/whatsapp/WhatsAppCampaignDetailsView";

export default function WhatsAppCampaignDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  return <WhatsAppCampaignDetailsView campaignId={resolvedParams.id} />;
}

