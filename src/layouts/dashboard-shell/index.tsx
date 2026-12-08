"use client";

import type { ReactNode } from "react";
import { ConvexAuthGuard } from "@/guards";
import { DashboardNav, UserSync } from "./components";

/** Wraps every dashboard page: auth guard, user sync and the tab navigation. */
const DashboardShell = ({ children }: { children: ReactNode }) => {
  return (
    <ConvexAuthGuard>
      <UserSync />
      <DashboardNav />
      {children}
    </ConvexAuthGuard>
  );
};

export default DashboardShell;
