import Card from "./Card";

export default function DashboardStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
}) {
  const toneClasses = {
    brand: "bg-brand-50 text-brand-700",
    teal: "bg-teal-50 text-teal-700",
    accent: "bg-accent-50 text-accent-600",
    neutral: "bg-slate-100 text-slate-700",
  };

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-extrabold text-charcoal sm:text-3xl">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
        {Icon && (
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              toneClasses[tone] || toneClasses.brand
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
    </Card>
  );
}
