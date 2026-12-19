import { requireSession } from "@/lib/auth/session";
import { AssistantClient } from "@/components/ai/assistant-client";

export default async function AssistantPage() {
  const session = await requireSession();

  return (
    <AssistantClient
      userName={session.full_name}
      roleName={session.role.name}
    />
  );
}
