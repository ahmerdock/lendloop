import type { LoanView } from "@/interfaces";

export const isOpenLoan = (loan: LoanView) =>
  loan.status === "pending" || loan.status === "approved";
