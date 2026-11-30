import Card from "../ui/Card";
import { formatINR } from "../../utils/formatters";

export default function BudgetBreakdown({ breakdown, estimatedTotal }) {
  const entries = [
    ["Transportation", breakdown?.transportation || 0],
    ["Accommodation", breakdown?.accommodation || 0],
    ["Food", breakdown?.food || 0],
    ["Activities", breakdown?.activities || 0],
    ["Miscellaneous", breakdown?.miscellaneous || 0],
  ];
  const max = Math.max(...entries.map(([, value]) => Number(value)), 1);

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-bold text-slate-900">Budget breakdown</h2>
      <p className="mt-1 text-xs text-slate-500">All amounts are approximate estimates.</p>
      <div className="mt-5 space-y-4">
        {entries.map(([label, value]) => (
          <div key={label}>
            <div className="mb-1.5 flex justify-between gap-3 text-sm">
              <span className="text-slate-600">{label}</span>
              <span className="font-bold text-slate-900">{formatINR(value)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-500"
                style={{ width: `${Math.max(3, (Number(value) / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-end justify-between border-t border-slate-100 pt-5">
        <span className="text-sm font-semibold text-slate-700">Estimated total (approx.)</span>
        <span className="text-2xl font-extrabold text-slate-900">{formatINR(estimatedTotal)}</span>
      </div>
    </Card>
  );
}
