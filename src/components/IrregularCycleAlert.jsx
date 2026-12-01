import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Card from './Card';

/**
 * IrregularCycleAlert component (Task 6.8)
 *
 * Displays a calm, reassuring, non-alarmist alert when cycle lengths fall outside
 * typical bounds (< 21 or > 38 days) or vary by more than 7 days.
 * Clearly communicates prediction windows as estimates and links to educational resources.
 */
export default function IrregularCycleAlert({
  cycleSummary = null,
  irregularStatus = null,
  isIrregular,
  reason,
  message,
  variation,
  minLength,
  maxLength,
  predictedPeriodRange,
  variant = 'dashboard',
  className = '',
}) {
  const [showDetails, setShowDetails] = useState(false);

  const effectiveIsIrregular =
    typeof isIrregular === 'boolean'
      ? isIrregular
      : Boolean(irregularStatus?.isIrregular ?? cycleSummary?.isIrregular);

  if (!effectiveIsIrregular) return null;

  const effectiveReason =
    reason ?? irregularStatus?.reason ?? cycleSummary?.irregularReason ?? null;
  const effectiveMessage =
    message ??
    irregularStatus?.message ??
    cycleSummary?.irregularMessage ??
    'Cycle variation observed. Predictions are shown as estimated ranges.';
  const effectiveVariation =
    variation ?? irregularStatus?.variation ?? cycleSummary?.cycleVariation ?? 0;
  const effectiveMin =
    minLength ?? irregularStatus?.minLength ?? cycleSummary?.cycleMinLength ?? null;
  const effectiveMax =
    maxLength ?? irregularStatus?.maxLength ?? cycleSummary?.cycleMaxLength ?? null;
  const effectiveRange =
    predictedPeriodRange ?? cycleSummary?.predictedPeriodRange ?? null;

  const reasonLabelMap = {
    too_short: 'Short Cycle (< 21d)',
    too_long: 'Long Cycle (> 38d)',
    high_variation: 'Cycle Variation (> 7d)',
  };

  const reasonBadge = reasonLabelMap[effectiveReason] || 'Pattern Notice';

  return (
    <Card
      role="region"
      aria-label="Irregular Cycle Alert"
      className={`bg-amber-50/85 border border-amber-200/90 space-y-3 shadow-xs ${className}`}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-lg shrink-0 shadow-2xs">
            ⚠️
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                Irregular Cycle Alert
              </span>
              <span className="text-[10px] font-semibold text-amber-800 bg-white px-2 py-0.5 rounded-full border border-amber-200">
                {reasonBadge}
              </span>
            </div>
            <h3 className="text-sm font-bold font-heading text-amber-950 mt-1">
              Noticeable Cycle Length Variation
            </h3>
          </div>
        </div>

        {effectiveMin && effectiveMax && effectiveMin !== effectiveMax && (
          <span className="text-[11px] font-bold text-amber-900 bg-white px-2.5 py-1 rounded-lg border border-amber-200 shrink-0">
            {effectiveMin}–{effectiveMax}d
          </span>
        )}
      </div>

      {/* Trigger Message */}
      <p className="text-xs text-amber-900 leading-relaxed font-medium">
        {effectiveMessage}
      </p>

      {/* Estimated Date Window Callout */}
      {effectiveRange && (
        <div className="bg-white/90 rounded-xl p-3 border border-amber-200/80 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">
              <span>📅</span>
              <span>Estimated Next Period Window</span>
            </span>
            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              ±{effectiveRange.marginDays} day buffer
            </span>
          </div>
          <p className="text-xs font-bold text-primary">
            Expected around {effectiveRange.earliestDate} to {effectiveRange.latestDate}
          </p>
          <p className="text-[11px] text-amber-800/90 leading-relaxed">
            When cycle lengths vary{effectiveVariation > 0 ? ` (currently by ${effectiveVariation} days)` : ''}, exact dates are less certain — we show an estimated window instead.
          </p>
        </div>
      )}

      {/* Expandable Educational Context */}
      <div>
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-amber-200/80 text-xs font-semibold text-amber-950 flex items-center justify-between transition-colors"
        >
          <span>Why cycles fluctuate &amp; helpful next steps</span>
          <span className="text-xs">{showDetails ? '▲' : '▼'}</span>
        </button>

        {showDetails && (
          <div className="mt-2 bg-white/90 rounded-xl p-3 border border-amber-200/80 text-[11px] text-amber-900 space-y-1.5 leading-relaxed">
            <p>
              • Occasional irregular cycles are common and can be influenced by stress, sleep disruption, travel, sudden diet changes, or physical exertion.
            </p>
            <p>
              • Continuing to log your bleeding days and symptoms helps your predictions adjust automatically using recent cycles.
            </p>
            <p>
              • If irregular patterns continue across 3 or more cycles, or come with heavy bleeding or severe pain, consider sharing your cycle history with a doctor (gynecologist).
            </p>
          </div>
        )}
      </div>

      {/* Action Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
        <Link
          to="/conditions/irregular-periods"
          className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-300/80 bg-white hover:bg-amber-50 text-amber-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>📖</span>
          <span>Irregular Periods Guide →</span>
        </Link>

        {variant === 'insights' ? (
          <Link
            to="/report"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-300/80 bg-white hover:bg-amber-50 text-amber-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>📋</span>
            <span>Open Doctor Report →</span>
          </Link>
        ) : (
          <Link
            to="/insights"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-300/80 bg-white hover:bg-amber-50 text-amber-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>🔍</span>
            <span>Review Pattern Insights →</span>
          </Link>
        )}
      </div>
    </Card>
  );
}
