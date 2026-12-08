import { redirect } from "next/navigation";

export default function CrmTrashRedirect() {
  redirect("/crm-leads?filter=archived");
}

