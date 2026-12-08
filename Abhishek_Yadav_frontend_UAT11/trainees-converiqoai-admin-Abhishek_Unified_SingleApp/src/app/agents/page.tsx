import { redirect } from "next/navigation";

export default function AgentsIndexRedirect() {
  redirect("/voice/agents");
}
