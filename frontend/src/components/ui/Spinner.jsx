import { Loader2 } from "lucide-react";

const SIZES = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-9 w-9",
};

export default function Spinner({ size = "md", label = "" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
      <Loader2 className={`${SIZES[size] || SIZES.md} animate-spin text-brand-600`} />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
}
