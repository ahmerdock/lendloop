import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import useAsyncAction from "@/hooks/use-async-action";
import type { IMyListing } from "@/interfaces";
import type { IToolDraft } from "./my-listings.interface";

const useMyListings = () => {
  const tools = useQuery(api.tools.mine);
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<IToolDraft | null>(null);
  const [creating, setCreating] = useState(false);
  const { error, run } = useAsyncAction();

  const onDelete = (tool: IMyListing) => {
    if (!confirm(`Delete "${tool.name}"? Pending requests will be declined.`))
      return;
    void run(() => remove({ toolId: tool._id }));
  };

  return {
    tools,
    error,
    creating,
    openCreate: () => setCreating(true),
    closeCreate: () => setCreating(false),
    editing,
    onEdit: (tool: IMyListing) => setEditing(tool),
    closeEdit: () => setEditing(null),
    onDelete,
  };
};

export default useMyListings;
