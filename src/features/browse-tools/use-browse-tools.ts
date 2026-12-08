import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Category } from "@convex/lib/constants";
import useAsyncAction from "@/hooks/use-async-action";
import type { IBrowseTool } from "@/interfaces";
import type { IBorrowTarget } from "./browse-tools.interface";

const useBrowseTools = () => {
  const [category, setCategory] = useState<Category | undefined>(undefined);
  const tools = useQuery(api.tools.browse, { category });
  const me = useQuery(api.users.me);
  const remove = useMutation(api.tools.remove);
  const [borrowing, setBorrowing] = useState<IBorrowTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { error, run } = useAsyncAction();

  const onRequest = (tool: IBrowseTool) => {
    setNotice(null);
    setBorrowing(tool);
  };

  // Admin moderation. Hiding the button is cosmetic; tools.remove checks the role.
  const onRemove = async (tool: IBrowseTool) => {
    if (
      !confirm(
        `Remove "${tool.name}" from LendLoop? Open requests will be declined.`,
      )
    )
      return;
    const ok = await run(() => remove({ toolId: tool._id }));
    if (ok) setNotice(`Removed "${tool.name}".`);
  };

  const onRequested = (name: string) =>
    setNotice(`Request sent for "${name}". Track it under My requests.`);

  return {
    category,
    setCategory,
    tools,
    isAdmin: me?.role === "admin",
    borrowing,
    closeBorrow: () => setBorrowing(null),
    notice,
    error,
    onRequest,
    onRemove,
    onRequested,
  };
};

export default useBrowseTools;
