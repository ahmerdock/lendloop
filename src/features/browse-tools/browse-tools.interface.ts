import type { Id } from "@convex/_generated/dataModel";
import type { IBrowseTool } from "@/interfaces";

/** The slice of a tool the borrow dialog needs. */
export interface IBorrowTarget {
  _id: Id<"tools">;
  name: string;
  ownerName: string;
  booked: { startDate: string; endDate: string }[];
}

export interface IToolCardProps {
  tool: IBrowseTool;
  isAdmin: boolean;
  onRequest: (tool: IBrowseTool) => void;
  onRemove: (tool: IBrowseTool) => void;
}

export interface IBorrowDialogProps {
  tool: IBorrowTarget | null;
  onClose: () => void;
  onRequested: (toolName: string) => void;
}
