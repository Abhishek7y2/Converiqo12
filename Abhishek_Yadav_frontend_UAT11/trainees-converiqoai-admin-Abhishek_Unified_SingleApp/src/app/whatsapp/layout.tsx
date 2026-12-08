"use client";

import React from "react";
import { WhatsAppLayout } from "@/components/whatsapp/WhatsAppLayout";

export default function WhatsAppLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return <WhatsAppLayout>{children}</WhatsAppLayout>;
}
