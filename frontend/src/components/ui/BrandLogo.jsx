import { useState } from "react";
import { Compass } from "lucide-react";

export const BRAND_NAME = "Dora";
export const BRAND_TAGLINE = "The Explorer";
export const BRAND_LOGO_URL =
  "https://media.craiyon.com/2025-04-15/zWdr9HN_RoelgNCpJmLQVg.webp";

export default function BrandLogo({
  size = "md",
  showText = true,
  className = "",
}) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === "lg"
      ? "h-12 w-12"
      : size === "sm"
      ? "h-8 w-8"
      : "h-10 w-10";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {!imgError ? (
        <img
          src={BRAND_LOGO_URL}
          alt={`${BRAND_NAME} — ${BRAND_TAGLINE} logo`}
          onError={() => setImgError(true)}
          className={`${dims} shrink-0 rounded-xl border border-slate-200/80 bg-white object-cover shadow-sm`}
        />
      ) : (
        <span
          className={`${dims} flex shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm`}
        >
          <Compass className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      {showText && (
        <span className="flex flex-col leading-tight">
          <span className="text-lg font-extrabold tracking-tight text-charcoal">
            {BRAND_NAME}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-600">
            {BRAND_TAGLINE}
          </span>
        </span>
      )}
    </span>
  );
}
