// Shared types inferred from the Convex functions, so the UI can never drift from the API.
import type { FunctionReturnType } from "convex/server";
import type { api } from "@convex/_generated/api";

export type { Availability } from "@convex/tools";
export type { LoanView } from "@convex/loans";

export type IBrowseTool = FunctionReturnType<typeof api.tools.browse>[number];
export type IMyListing = FunctionReturnType<typeof api.tools.mine>[number];

/** Which side of a loan the viewer is on; decides which actions a loan card offers. */
export type TPerspective = "borrower" | "owner" | "admin";
