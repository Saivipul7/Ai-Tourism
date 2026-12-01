import Card from "../ui/Card";
import { formatINR } from "../../utils/formatters";

export function formatCurrencyAmount(amountINR, currency = "INR", rate = 1) {
  const numeric = Number(amountINR || 0);
  if (!currency || currency === "INR" || !rate) {
    return formatINR(numeric);
  }
  const converted = numeric * rate;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "USD" || currency === "EUR" || currency === "GBP" ? 2 : 0,
  }).format(converted);
}

export default function BudgetBreakdown({
  breakdown,
  estimatedTotal,
  currency = "INR",
  exchangeRate = 1,
  rateUpdatedAt = null,
}) {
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
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-charcoal">Budget breakdown</h2>
          <p className="mt-1 text-xs text-slate-500">
            All amounts are approximate estimates, not live prices.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {entries.map(([label, value]) => (
          <div key={label}>
            <div className="mb-1.5 flex justify-between gap-3 text-sm">
              <span className="text-slate-600">{label}</span>
              <span className="font-bold text-charcoal">
                {formatCurrencyAmount(value, currency, exchangeRate)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-600"
                style={{ width: `${Math.max(3, (Number(value) / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-end justify-between border-t border-slate-100 pt-5">
        <span className="text-sm font-semibold text-slate-700">Estimated total (approx.)</span>
        <span className="text-2xl font-extrabold text-charcoal">
          {formatCurrencyAmount(estimatedTotal, currency, exchangeRate)}
        </span>
      </div>

      {currency !== "INR" && rateUpdatedAt && (
        <p className="mt-2 text-xs text-slate-500">
          Converted from {formatINR(estimatedTotal)} via live rates (updated {rateUpdatedAt}).
        </p>
      )}
    </Card>
  );
}
