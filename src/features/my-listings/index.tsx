"use client";

import CustomButton from "@/components/custom-button";
import EmptyState from "@/components/empty-state";
import ErrorText from "@/components/error-text";
import Loading from "@/components/loading";
import PageHeading from "@/components/page-heading";
import { ListingCard, ToolFormDialog } from "./components";
import useMyListings from "./use-my-listings";

const MyListings = () => {
  const {
    tools,
    error,
    creating,
    openCreate,
    closeCreate,
    editing,
    onEdit,
    closeEdit,
    onDelete,
  } = useMyListings();

  return (
    <div>
      <PageHeading
        title="My listings"
        subtitle="Tools you lend to the neighbourhood."
        action={<CustomButton onClick={openCreate}>+ List a tool</CustomButton>}
      />
      <ErrorText>{error}</ErrorText>

      {tools === undefined ? (
        <Loading />
      ) : tools.length === 0 ? (
        <EmptyState title="You haven't listed anything yet">
          Got a ladder or a pressure washer gathering dust? List it.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => (
            <ListingCard
              key={tool._id}
              tool={tool}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}

      <ToolFormDialog open={creating} onClose={closeCreate} />
      <ToolFormDialog
        open={editing !== null}
        initial={editing ?? undefined}
        onClose={closeEdit}
      />
    </div>
  );
};

export default MyListings;
