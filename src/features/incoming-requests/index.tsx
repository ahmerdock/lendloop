"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import PageHeading from "@/components/page-heading";
import { LoanSections } from "../components";

const IncomingRequests = () => {
  const loans = useQuery(api.loans.incoming);
  return (
    <div>
      <PageHeading
        title="Incoming requests"
        subtitle="Requests for your tools. Approve, decline, and mark returns here."
      />
      <LoanSections
        loans={loans}
        perspective="owner"
        emptyTitle="No requests for your tools yet"
        emptyText="When a neighbour asks to borrow one of your listings it shows up here."
      />
    </div>
  );
};

export default IncomingRequests;
