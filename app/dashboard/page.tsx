"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {canReadBusinessModule,dashboardModules} from "../../lib/business-access";

type Me = { authenticated: boolean; user?: { fullName: string }; businessId?: string; role?: string; isSuperAdmin?: boolean };
const groups = [
  { title: "Daily operations", description: "The tools you use to run the business every day.", items: [
    { label: "Customers", href: "/customers", icon: "👥", detail: "Customer records and relationships" },
    { label: "Inventory", href: "/inventory", icon: "📦", detail: "Products, stock and adjustments" },
    { label: "Invoices", href: "/invoices", icon: "🧾", detail: "Create and manage bills" },
    { label: "Payments", href: "/payments", icon: "💳", detail: "Track collections and dues" },
    { label: "Purchases", href: "/purchases", icon: "🛒", detail: "Purchase entries and stock intake" },
    { label: "Suppliers", href: "/suppliers", icon: "🏭", detail: "Supplier directory and details" },
  ]},
  { title: "Finance & oversight", description: "Keep a clear view of spending and business performance.", items: [
    { label: "Expenses", href: "/expenses", icon: "📊", detail: "Record operating expenses" },
    { label: "Refunds & returns", href: "/refunds", icon: "↩️", detail: "Manage customer returns" },
    { label: "Business reports", href: "/reports", icon: "📈", detail: "Review business summaries" },
    { label: "Staff", href: "/staff", icon: "👤", detail: "Review roles and team access" },
    { label: "Super Admin", href: "/admin", icon: "🛡️", detail: "Platform administration" },
  ]},
  { title: "Other workspaces", description: "Additional tools and experiences in the platform.", items: [
    { label: "Business preview", href: "/business", icon: "🏢", detail: "Business workspace overview" },
    { label: "Event bookings", href: "/bookings", icon: "📅", detail: "Events, schedules and advances" },
    { label: "Digital catalog", href: "/catalog", icon: "🗂️", detail: "Products and service catalog" },
    { label: "News & blog", href: "/news", icon: "✍️", detail: "Content planning workspace" },
    { label: "Online tools", href: "/tools", icon: "🧰", detail: "Everyday business utilities" },
    { label: "Marketing", href: "/marketing", icon: "📣", detail: "Campaign planning preview" },
    { label: "Brand Studio", href: "/brand", icon: "✨", detail: "Brand and creative workspace" },
    { label: "WhatsApp", href: "/whatsapp", icon: "💬", detail: "Messaging workflow preview" },
  ]},
] as const;

export default function Dashboard() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError,setLogoutError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) { router.replace("/login"); return null; }
        if (!response.ok) throw new Error("Workspace could not be loaded.");
        return response.json();
      })
      .then((data) => { if (active && data) setMe(data); })
      .catch(() => { if (active) setError("We could not load your workspace. Check your connection and try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  async function logout() {
    setLoggingOut(true);
    try { await fetch("/api/auth/logout", { method: "POST" }); }
    finally { router.replace("/login"); }
  }

  async function logoutAll() {
    if (!window.confirm("Sign out of all your business sessions on every device?")) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout-all", {method:"POST"});
      if (!response.ok) throw new Error();
      router.replace("/login");
    } catch {
      setLogoutError("Could not sign out of all devices. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  if (loading) return <main className="dashboard-shell"><section className="dashboard-loading" aria-live="polite"><span className="loading-mark">N</span><h1>Preparing your workspace</h1><p>Checking your secure session…</p></section></main>;
  if (error || !me) return <main className="dashboard-shell"><section className="dashboard-loading"><h1>Workspace unavailable</h1><p className="status-error" role="alert">{error || "Please sign in to continue."}</p><Link className="button button-primary" href="/login">Return to sign in</Link></section></main>;

  const visibleGroups = groups.map((group) => ({ ...group, items: group.items.filter((item) => item.href === "/admin" ? me.isSuperAdmin : dashboardModules[item.href] ? canReadBusinessModule(me.role || "", dashboardModules[item.href]) : true) })).filter((group) => group.items.length > 0);
  const totalModules = visibleGroups.reduce((total, group) => total + group.items.length, 0);
  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link className="dashboard-brand" href="/" aria-label="Narayan Enterprises home"><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Business workspace</small></span></Link>
        <div className="dashboard-account"><span className="account-avatar">{(me.user?.fullName || "B").trim().charAt(0).toUpperCase()}</span><span className="account-name">{me.user?.fullName || "Business owner"}<small>{me.role || "Member"}</small></span><button className="signout-button" onClick={logout} disabled={loggingOut}>{loggingOut ? "Signing out…" : "Sign out"}</button></div>
      </header>

      <div className="dashboard-content">
        <div><button className="signout-button" onClick={logoutAll} disabled={loggingOut}>Sign out all devices</button>{logoutError && <p role="alert" className="status-error">{logoutError}</p>}</div>
        <section className="dashboard-welcome">
          <div className="welcome-copy">
            <span className="dashboard-eyebrow"><span className="status-dot" /> AUTHENTICATED WORKSPACE</span>
            <p className="welcome-kicker">YOUR BUSINESS, IN ONE PLACE</p>
            <h1>Welcome back, <span>{me.user?.fullName || "Business owner"}</span></h1>
            <p className="welcome-description">A clear view of your everyday operations, finance and business tools.</p>
            <div className="welcome-meta"><span className="role-chip">{me.role || "Member"}</span><span className="secure-note">🔒 Secure session</span></div>
          </div>
          <div className="welcome-art" aria-hidden="true"><div className="welcome-art-ring" /><div className="welcome-art-card"><span>WORKSPACE OVERVIEW</span><div className="art-chart"><i /><i /><i /><i /><i /></div><div className="art-lines"><i /><i /></div><div className="art-pills"><i /><i /><i /></div></div></div>
        </section>

        <section className="workspace-overview" aria-label="Workspace overview">
          <div className="overview-item"><span className="overview-icon">🧭</span><span><strong>{totalModules.toString().padStart(2, "0")}</strong><small>Workspace links</small></span></div>
          <div className="overview-item"><span className="overview-icon">⚡</span><span><strong>One place</strong><small>Daily operations</small></span></div>
          <div className="overview-item"><span className="overview-icon">🔐</span><span><strong>{me.role || "Member"}</strong><small>Current access role</small></span></div>
        </section>

        {visibleGroups.map((group, index) => (
          <section className="dashboard-section" key={group.title}>
            <div className="dashboard-section-heading"><div><p className="section-kicker">WORKSPACE {String(index + 1).padStart(2, "0")}</p><h2>{group.title}</h2><p>{group.description}</p></div><span className="section-total">{String(group.items.length).padStart(2, "0")} MODULES</span></div>
            <div className="dashboard-module-grid">
              {group.items.map((item) => (
                <Link className="dashboard-module-card" href={item.href} key={item.href}>
                  <span className="dashboard-module-icon" aria-hidden="true">{item.icon}</span>
                  <span className="dashboard-module-copy"><strong>{item.label}</strong><small>{item.detail}</small></span>
                  <span className="dashboard-module-arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          </section>
        ))}

        <aside className="dashboard-notice"><span className="notice-icon">i</span><p><strong>Development environment.</strong> Use sample records only until database migrations, access controls, backups, recovery and production checks are verified.</p></aside>
      </div>
      <footer className="dashboard-footer"><span>© {new Date().getFullYear()} M/S Narayan Enterprises</span><span>Business workspace · Development preview</span></footer>
    </main>
  );
}
