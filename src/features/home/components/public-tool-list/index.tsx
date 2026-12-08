"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { categoryLabel } from "@convex/lib/constants";
import Badge from "@/components/badge";
import EmptyState from "@/components/empty-state";
import Loading from "@/components/loading";

/** Read-only catalogue for signed-out visitors: name and category only, no owners. */
const PublicToolList = () => {
  const tools = useQuery(api.tools.publicList);

  if (tools === undefined) return <Loading />;
  if (tools.length === 0) {
    return (
      <EmptyState title="No tools listed yet">
        Be the first to lend something.
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <li
          key={tool._id}
          className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3"
        >
          <span className="font-medium">{tool.name}</span>
          <Badge>{categoryLabel(tool.category)}</Badge>
        </li>
      ))}
    </ul>
  );
};

export default PublicToolList;
