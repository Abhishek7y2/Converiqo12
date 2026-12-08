import { redirect } from "next/navigation";

export default async function AgentByIdRedirect({
  params,
}: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const resolvedParams = await params;
  const agentId = resolvedParams?.id || "agent-101";
  redirect(`/voice/agents/${agentId}`);
}
