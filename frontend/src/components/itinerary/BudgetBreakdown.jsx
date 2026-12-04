import Card from "../ui/Card";
import Badge from "../ui/Badge";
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
  detailedBreakdown = null,
  estimatedTotal,
  perPersonEstimated = null,
  costAssumptions = [],
  currency = "INR",
  exchangeRate = 1,
  rateUpdatedAt = null,
}) {
  const entries = detailedBreakdown
    ? [
        ["Outbound & return travel", detailedBreakdown.outbound_return_transport || 0],
        ["Accommodation", detailedBreakdown.accommodation || 0],
        ["Food & dining", detailedBreakdown.food || 0],
        ["Local transport", detailedBreakdown.local_transport || 0],
        ["Attractions & activities", detailedBreakdown.activities || 0],
        ["Miscellaneous buffer", detailedBreakdown.miscellaneous || 0],
      ]
    : [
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
          <h2 className="text-lg font-bold text-charcoal">
            {detailedBreakdown ? "6-Category Cost Breakdown" : "Budget breakdown"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Transparent server-reconciled estimates, not live booking quotes.
          </p>
        </div>
        <Badge variant="neutral">Estimated</Badge>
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

      <div className="mt-6 space-y-1 border-t border-slate-100 pt-5">
        <div className="flex items-end justify-between">
          <span className="text-sm font-semibold text-slate-700">Estimated total (group)</span>
          <span className="text-2xl font-extrabold text-charcoal">
            {formatCurrencyAmount(estimatedTotal, currency, exchangeRate)}
          </span>
        </div>
        {perPersonEstimated !== null && perPersonEstimated !== undefined && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Estimated per person</span>
            <span className="font-semibold text-charcoal">
              {formatCurrencyAmount(perPersonEstimated, currency, exchangeRate)}
            </span>
          </div>
        )}
      </div>

      {currency !== "INR" && rateUpdatedAt && (
        <p className="mt-2 text-xs text-slate-500">
          Converted from {formatINR(estimatedTotal)} via live rates (updated {rateUpdatedAt}).
        </p>
      )}

      {costAssumptions?.length > 0 && (
        <details className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold text-charcoal">
            View cost calculation assumptions
          </summary>
          <ul className="mt-2 space-y-1.5 pl-4 list-disc">
            {costAssumptions.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
