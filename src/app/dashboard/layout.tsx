import { DashboardShell } from "@/layouts";

const DashboardLayout = ({ children }: LayoutProps<"/dashboard">) => (
  <DashboardShell>{children}</DashboardShell>
);

export default DashboardLayout;
