"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import EmptyState from "@/components/empty-state";
import Loading from "@/components/loading";
import PageHeading from "@/components/page-heading";
import { LoanSections } from "../components";
import { AutomationHealth, Members } from "./components";

// The admin page is hidden from non-admins in the nav, but that is cosmetic: every query
// and mutation used here calls requireAdmin on the server and throws FORBIDDEN otherwise.
const AllLoans = () => {
  const loans = useQuery(api.loans.allForAdmin);
  return (
    <LoanSections
      loans={loans}
      perspective="admin"
      emptyTitle="No loans yet"
      emptyText="Requests from all users will appear here."
    />
  );
};

const Admin = () => {
  const me = useQuery(api.users.me);
  if (me === undefined) return <Loading />;
  if (me?.role !== "admin") {
    return (
      <EmptyState title="Admins only">
        You don&apos;t have access to this page.
      </EmptyState>
    );
  }
  return (
    <div className="space-y-10">
      <PageHeading
        title="Admin"
        subtitle="Moderate listings from Browse tools. Manage lenders and watch the automations here."
      />
      <AutomationHealth />
      <Members />
      <section>
        <h2 className="mb-3 text-lg font-semibold">All loans</h2>
        <AllLoans />
      </section>
    </div>
  );
};

export default Admin;
