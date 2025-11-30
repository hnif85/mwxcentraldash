import AppSidebar from "@/components/AppSidebar";
import React from "react";

export default function OrganizationsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="app-main">{children}</main>
    </div>
  );
}
