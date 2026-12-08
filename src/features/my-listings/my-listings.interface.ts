import type { Id } from "@convex/_generated/dataModel";
import type { Category, Condition } from "@convex/lib/constants";
import type { IMyListing } from "@/interfaces";

/** Form state for creating (no _id) or editing (with _id) a listing. */
export interface IToolDraft {
  _id?: Id<"tools">;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
}

export interface IListingCardProps {
  tool: IMyListing;
  onEdit: (tool: IMyListing) => void;
  onDelete: (tool: IMyListing) => void;
}

export interface IToolFormDialogProps {
  open: boolean;
  onClose: () => void;
  initial?: IToolDraft;
}
