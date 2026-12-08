import type { LoanView, TPerspective } from "@/interfaces";

export interface ILoanSectionsProps {
  loans: LoanView[] | undefined;
  perspective: TPerspective;
  emptyTitle: string;
  emptyText: string;
}
