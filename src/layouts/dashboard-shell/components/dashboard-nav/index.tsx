"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import Badge from "@/components/badge";
import { cn } from "@/lib/utils";
import { ADMIN_LINK, DASHBOARD_LINKS } from "../../dashboard-shell.data";

const DashboardNav = () => {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const links =
    me?.role === "admin" ? [...DASHBOARD_LINKS, ADMIN_LINK] : DASHBOARD_LINKS;

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
      <nav className="flex flex-wrap gap-1 rounded-xl border border-line bg-card p-1">
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-brand text-white"
                  : "text-muted hover:bg-paper hover:text-ink",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      {me && (
        <div className="flex items-center gap-2 text-sm text-muted">
          Hi {me.name}
          {me.trustedLender && <Badge tone="green">Trusted Lender</Badge>}
          {me.role === "admin" && <Badge tone="amber">Admin</Badge>}
        </div>
      )}
    </div>
  );
};

export default DashboardNav;
