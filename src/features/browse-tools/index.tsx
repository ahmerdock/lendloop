"use client";

import { CATEGORIES } from "@convex/lib/constants";
import EmptyState from "@/components/empty-state";
import ErrorText from "@/components/error-text";
import Loading from "@/components/loading";
import PageHeading from "@/components/page-heading";
import { BorrowDialog, FilterChip, ToolCard } from "./components";
import useBrowseTools from "./use-browse-tools";

const BrowseTools = () => {
  const {
    category,
    setCategory,
    tools,
    isAdmin,
    borrowing,
    closeBorrow,
    notice,
    error,
    onRequest,
    onRemove,
    onRequested,
  } = useBrowseTools();

  return (
    <div>
      <PageHeading
        title="Browse tools"
        subtitle="Everything in the library, with live availability."
      />

      <div
        className="mb-6 flex flex-wrap gap-2"
        role="group"
        aria-label="Filter by category"
      >
        <FilterChip active={!category} onClick={() => setCategory(undefined)}>
          All
        </FilterChip>
        {CATEGORIES.map((c) => (
          <FilterChip
            key={c.value}
            active={category === c.value}
            onClick={() => setCategory(c.value)}
          >
            {c.label}
          </FilterChip>
        ))}
      </div>

      {notice && (
        <p className="mb-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          {notice}
        </p>
      )}
      <ErrorText>{error}</ErrorText>

      {tools === undefined ? (
        <Loading />
      ) : tools.length === 0 ? (
        <EmptyState title="Nothing here yet">
          {category
            ? "No tools in this category."
            : "List the first tool from My listings."}
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard
              key={tool._id}
              tool={tool}
              isAdmin={isAdmin}
              onRequest={onRequest}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}

      <BorrowDialog
        tool={borrowing}
        onClose={closeBorrow}
        onRequested={onRequested}
      />
    </div>
  );
};

export default BrowseTools;
