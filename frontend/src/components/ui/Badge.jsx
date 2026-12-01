const BADGE_VARIANTS = {
  brand: "bg-brand-50 text-brand-700 border-brand-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  accent: "bg-accent-50 text-accent-700 border-accent-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function Badge({ children, variant = "neutral", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
