"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import PageHeading from "@/components/page-heading";
import { LoanSections } from "../components";

const MyRequests = () => {
  const loans = useQuery(api.loans.myRequests);
  return (
    <div>
      <PageHeading
        title="My requests"
        subtitle="Things you've asked to borrow."
      />
      <LoanSections
        loans={loans}
        perspective="borrower"
        emptyTitle="No requests yet"
        emptyText="Find something under Browse tools and request it."
      />
    </div>
  );
};

export default MyRequests;
