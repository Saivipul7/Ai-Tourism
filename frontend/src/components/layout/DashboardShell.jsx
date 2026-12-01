import Badge from "../ui/Badge";

export default function DashboardShell({
  portalLabel,
  portalBadgeVariant = "brand",
  title,
  subtitle,
  headerAction = null,
  navItems = [],
  activeTab,
  onTabChange,
  sidebarFooter = null,
  children,
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Role Sidebar */}
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card lg:sticky lg:top-24">
            <div className="border-b border-slate-100 pb-4">
              <Badge variant={portalBadgeVariant}>{portalLabel}</Badge>
              <h1 className="mt-2.5 text-xl font-extrabold text-charcoal">{title}</h1>
              {subtitle && <p className="mt-1 text-xs leading-relaxed text-slate-500">{subtitle}</p>}
            </div>

            <nav
              aria-label={`${portalLabel} navigation`}
              className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                      active
                        ? "bg-brand-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-canvas hover:text-charcoal"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge !== null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {sidebarFooter && (
              <div className="mt-4 border-t border-slate-100 pt-4">{sidebarFooter}</div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="min-w-0 space-y-6 lg:col-span-9">
          {headerAction && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-card">
              {headerAction}
            </div>
          )}
          {children}
        </section>
      </div>
    </div>
  );
}
