"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import apiClient from "@/services/api/api-client";
import VisualFlowBuilder from "../../automation/components/VisualFlowBuilder";
import { INITIAL_AUTOMATION_FLOWS } from "../../automation/data/automationData";

export default function AutomationFlowBuilderPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : (params?.id as string) || "157";

  const flow = INITIAL_AUTOMATION_FLOWS.find((f) => f.id === id);
  const [flowName, setFlowName] = useState(
    flow?.name || (id === "157" ? "interested lead" : `Flow #${id}`)
  );

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    apiClient
      .get(`/api/v1/automations/${id}`)
      .then((res) => {
        const d = res.data?.data || res.data;
        if (mounted && d?.name) setFlowName(d.name);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [id]);

  return <VisualFlowBuilder flowId={id} flowName={flowName} />;
}
