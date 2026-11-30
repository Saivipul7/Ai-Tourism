export default function Card({ children, className = "", hover = false, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${
        hover ? "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft" : ""
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
