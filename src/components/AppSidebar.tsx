/* eslint-disable react-hooks/rules-of-hooks */
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  /* { href: "/reports", label: "Reports" },*/
  { href: "/events", label: "Events" },
  { href: "/organizations", label: "Organizations" },

];

export default function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="app-sidebar">
      <div className="app-brand">
        <div className="app-brand-icon">CC</div>
        <div>
          <div className="app-brand-title">Command Center</div>
          <div className="app-brand-sub">Admin</div>
        </div>
      </div>
      <nav className="app-nav">
        {links.map((link) => {
          const active = pathname?.startsWith(link.href);
          return (
            <Link key={link.href} href={link.href} className={`app-nav-item ${active ? "active" : ""}`}>
              {link.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
