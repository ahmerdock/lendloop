"use client";

import Badge from "@/components/badge";
import Card from "@/components/card";
import CustomButton from "@/components/custom-button";
import ErrorText from "@/components/error-text";
import { formatRange } from "@/lib/format";
import { ActivityList } from "./components";
import type { ILoanCardProps } from "./loan-card.interface";
import useLoanCard from "./use-loan-card";

/** One loan. Which side of the loan the viewer is on decides which actions are offered. */
const LoanCard = (props: ILoanCardProps) => {
  const { loan, perspective } = props;
  const {
    busy,
    error,
    status,
    who,
    canDecide,
    canCancel,
    canReturn,
    onApprove,
    onDecline,
    onCancel,
    onReturn,
  } = useLoanCard(loan, perspective);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">
            {loan.toolName}
            {loan.toolRemoved && (
              <span className="ml-2 text-xs font-normal text-muted">
                (listing removed)
              </span>
            )}
          </h3>
          <p className="text-sm text-muted">
            {formatRange(loan.startDate, loan.endDate)} · {who}
            {perspective === "borrower" && loan.ownerTrusted && (
              <span className="ml-1.5">
                <Badge tone="green">Trusted Lender</Badge>
              </span>
            )}
          </p>
          {loan.note && perspective !== "borrower" && (
            <p className="mt-1 text-sm italic text-muted">
              &ldquo;{loan.note}&rdquo;
            </p>
          )}
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <ActivityList activity={loan.activity} />
        <div className="flex gap-2">
          {canDecide && (
            <>
              <CustomButton
                variant="secondary"
                disabled={busy}
                onClick={onDecline}
              >
                Decline
              </CustomButton>
              <CustomButton disabled={busy} onClick={onApprove}>
                Approve
              </CustomButton>
            </>
          )}
          {canCancel && (
            <CustomButton
              variant="secondary"
              disabled={busy}
              onClick={onCancel}
            >
              Cancel request
            </CustomButton>
          )}
          {canReturn && (
            <CustomButton disabled={busy} onClick={onReturn}>
              Mark returned
            </CustomButton>
          )}
        </div>
      </div>
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>
    </Card>
  );
};

export default LoanCard;
