import Link from "next/link";

const modules = [
  { name: "Business Management", description: "Customers, inventory, billing, purchases and business reports.", href: "/business", status: "Core workspace", number: "01" },
  { name: "Wedding & Event Booking", description: "Manage event enquiries, service details, schedules and advances.", href: "/bookings", status: "Booking module", number: "02" },
  { name: "Customer Portal", description: "A preview of the customer account and service journey.", href: "/business", status: "Preview", number: "03" },
  { name: "WhatsApp SaaS", description: "Messaging workflows and reply-rule workspace preview.", href: "/whatsapp", status: "Preview", number: "04" },
  { name: "News & Blogging", description: "Plan and manage article content in one workspace.", href: "/news", status: "Preview", number: "05" },
  { name: "Online Tools Hub", description: "Useful business calculators and everyday utility tools.", href: "/tools", status: "Preview", number: "06" },
  { name: "Marketing Automation", description: "Campaign planning and publishing calendar preview.", href: "/marketing", status: "Preview", number: "07" },
  { name: "AI Brand Studio", description: "A workspace preview for brand identity and creative work.", href: "/brand", status: "Preview", number: "08" },
  { name: "Digital Catalog", description: "Present products, services and catalog information.", href: "/catalog", status: "Preview", number: "09" },
] as const;

export default function Home() {
  return (
    <main className="site-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Narayan Enterprises home">
          <span className="brand-mark" aria-hidden="true">N</span>
          <span><strong>Narayan Enterprises</strong><small>Business workspace</small></span>
        </Link>
        <nav className="top-actions" aria-label="Account">
          <Link className="nav-link" href="/login">Sign in</Link>
          <Link className="button button-small" href="/signup">Create account</Link>
        </nav>
      </header>

      <div className="page-content" id="main-content">
        <section className="hero-panel" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow"><span className="status-dot" /> Development preview</span>
            <p className="hero-kicker">One connected place to run your business</p>
            <h1 id="hero-title">M/S NARAYAN <span>ENTERPRISES</span></h1>
            <p className="hero-description">
              Manage day-to-day operations, billing, inventory and customer services from a single workspace.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/signup">Create your workspace <span aria-hidden="true">→</span></Link>
              <Link className="button button-quiet" href="/login">I already have an account</Link>
            </div>
            <p className="hero-note">Mobile-friendly today. Built to grow with your business.</p>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
            <div className="visual-card">
              <span className="visual-card-label">YOUR WORKSPACE</span>
              <div className="visual-bars"><i /><i /><i /></div>
              <div className="visual-card-line" />
              <div className="visual-card-line short" />
              <div className="visual-metrics"><span /><span /><span /></div>
            </div>
          </div>
        </section>

        <section className="modules-section" aria-labelledby="modules-title">
          <div className="section-intro">
            <div>
              <p className="section-kicker">YOUR WORKSPACE</p>
              <h2 id="modules-title">Explore your modules</h2>
              <p className="section-description">Choose a workspace to continue. Preview labels identify features still under development.</p>
            </div>
            <span className="module-count">09 workspaces</span>
          </div>

          <div className="module-grid">
            {modules.map((module) => (
              <article className="module-card" key={module.name}>
                <div className="module-card-top">
                  <span className="module-number">MODULE {module.number}</span>
                  <span className={module.status === "Preview" ? "module-status status-preview" : "module-status status-core"}>{module.status}</span>
                </div>
                <h3>{module.name}</h3>
                <p>{module.description}</p>
                <Link className="module-action" href={module.href}>
                  Open workspace <span aria-hidden="true">↗</span>
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="notice-panel" aria-label="Environment notice">
          <span className="notice-icon" aria-hidden="true">i</span>
          <p><strong>Development environment.</strong> Use test data only. Production release requires verified database migrations, access controls, backups, recovery testing and end-to-end checks.</p>
        </section>
      </div>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} M/S Narayan Enterprises</span>
        <span>Secure business workspace · Development preview</span>
      </footer>
    </main>
  );
}
