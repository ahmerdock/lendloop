import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import useAsyncAction from "@/hooks/use-async-action";
import type { LoanView, TPerspective } from "@/interfaces";
import { LOAN_STATUS } from "./loan-card.data";

const useLoanCard = (loan: LoanView, perspective: TPerspective) => {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const cancel = useMutation(api.loans.cancel);
  const markReturned = useMutation(api.loans.markReturned);
  const { busy, error, run } = useAsyncAction();
  const args = { loanId: loan._id };

  const status = loan.isOverdue
    ? { label: "Overdue", tone: "clay" as const }
    : loan.isActive
      ? { label: "On loan", tone: "green" as const }
      : LOAN_STATUS[loan.status];

  const who =
    perspective === "borrower"
      ? `from ${loan.ownerName}`
      : perspective === "owner"
        ? `requested by ${loan.borrowerName}`
        : `${loan.borrowerName} borrowing from ${loan.ownerName}`;

  // The UI only offers actions the viewer is allowed to take; the server checks again.
  const canDecide = perspective === "owner" && loan.status === "pending";
  const canCancel = perspective === "borrower" && loan.status === "pending";
  const canReturn =
    (perspective === "owner" || perspective === "admin") && loan.isActive;

  return {
    busy,
    error,
    status,
    who,
    canDecide,
    canCancel,
    canReturn,
    onApprove: () => run(() => approve(args)),
    onDecline: () => run(() => decline(args)),
    onCancel: () => run(() => cancel(args)),
    onReturn: () => run(() => markReturned(args)),
  };
};

export default useLoanCard;
