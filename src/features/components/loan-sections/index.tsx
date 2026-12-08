"use client";

import EmptyState from "@/components/empty-state";
import Loading from "@/components/loading";
import type { LoanView, TPerspective } from "@/interfaces";
import LoanCard from "../loan-card";
import type { ILoanSectionsProps } from "./loan-sections.interface";
import { isOpenLoan } from "./loan-sections.utils";

const Section = ({
  title,
  loans,
  perspective,
}: {
  title: string;
  loans: LoanView[];
  perspective: TPerspective;
}) => {
  if (loans.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
        {title} ({loans.length})
      </h2>
      <div className="space-y-3">
        {loans.map((loan) => (
          <LoanCard key={loan._id} loan={loan} perspective={perspective} />
        ))}
      </div>
    </section>
  );
};

/** Splits loans into "Open" and "History" so the actionable ones come first. */
const LoanSections = (props: ILoanSectionsProps) => {
  const { loans, perspective, emptyTitle, emptyText } = props;
  if (loans === undefined) return <Loading />;
  if (loans.length === 0)
    return <EmptyState title={emptyTitle}>{emptyText}</EmptyState>;

  return (
    <div className="space-y-8">
      <Section
        title="Open"
        loans={loans.filter(isOpenLoan)}
        perspective={perspective}
      />
      <Section
        title="History"
        loans={loans.filter((l) => !isOpenLoan(l))}
        perspective={perspective}
      />
    </div>
  );
};

export default LoanSections;
