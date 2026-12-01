import React from 'react';
import { Link } from 'react-router-dom';
import Card from './Card';
import { calculatePhaseCountdowns } from '../utils/cycleCalculator';

/**
 * PhaseCountdownCard component (Task 6.6)
 *
 * Provides in-app cycle phase countdowns, gentle preparation reminders,
 * and quick links to phase-specific nutrition guides and the AI assistant.
 */
export default function PhaseCountdownCard({
  cycleSummary = null,
  lastPeriodStartDate = null,
  cycleLength = 28,
  periodLength = 5,
  targetDate = new Date(),
  className = '',
}) {
  if (!lastPeriodStartDate && !cycleSummary) {
    return null;
  }

  const countdowns = calculatePhaseCountdowns({
    lastPeriodStartDate: lastPeriodStartDate || cycleSummary?.lastPeriodStartDate,
    cycleLength: cycleLength || cycleSummary?.effectiveCycleLength,
    periodLength,
    targetDate,
    cycleSummary,
  });

  if (!countdowns) return null;

  const { activePhase, nextPhase, phases, isLate, daysLate, nextPeriodDate } =
    countdowns;

  // Determine nutrition link target
  const tipsPhase =
    nextPhase?.phase === 'late' || nextPhase?.phase === 'menstrual'
      ? 'menstrual'
      : nextPhase?.phase || 'menstrual';

  return (
    <Card
      role="region"
      aria-label="Cycle Phase Countdown and Reminder"
      className={`border border-pink-200/80 bg-gradient-to-br from-pink-50/50 via-purple-50/30 to-white space-y-4 shadow-xs ${className}`}
    >
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-base">⏰</span>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-heading">
            Cycle Phase Reminder
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[11px] text-textMuted font-medium">Current:</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-pink-200 text-textMain shadow-2xs">
            {activePhase.icon} {activePhase.name}
          </span>
        </div>
      </div>

      {/* Hero Countdown Banner */}
      <div
        className={`p-3.5 rounded-xl border ${
          isLate
            ? 'bg-rose-50/80 border-rose-200 text-rose-950'
            : 'bg-white/95 border-pink-100 text-textMain shadow-xs'
        } space-y-2`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0 shadow-2xs ${
              isLate
                ? 'bg-rose-100 border border-rose-200 text-rose-800'
                : 'bg-primary-soft border border-pink-200 text-primary'
            }`}
          >
            {nextPhase.icon}
          </div>

          <div className="space-y-0.5 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold font-heading">
                {isLate
                  ? `Period is ${daysLate} day${daysLate > 1 ? 's' : ''} late`
                  : `${nextPhase.name} begins ${nextPhase.countdownText}`}
              </h3>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  isLate
                    ? 'bg-rose-200/70 text-rose-900 border border-rose-300'
                    : 'bg-primary-soft text-primary border border-pink-200'
                }`}
              >
                {isLate ? 'Overdue' : 'Upcoming'}
              </span>
            </div>

            <p className="text-xs text-textMuted">
              {isLate
                ? `Expected period date was around ${nextPeriodDate}`
                : cycleSummary?.isIrregular &&
                  cycleSummary?.predictedPeriodRange &&
                  nextPhase?.phase === 'menstrual'
                ? `Estimated window: ${cycleSummary.predictedPeriodRange.earliestDate} to ${cycleSummary.predictedPeriodRange.latestDate}`
                : `Expected around ${nextPhase.startDate}`}
            </p>
          </div>
        </div>

        {/* Gentle Preparation Tip */}
        {nextPhase.tip && (
          <div
            className={`text-xs p-2.5 rounded-lg leading-relaxed ${
              isLate
                ? 'bg-rose-100/60 text-rose-900 border border-rose-200/60'
                : 'bg-background/80 text-textMuted border border-pink-100/70'
            }`}
          >
            <p className="flex items-start gap-1.5">
              <span className="shrink-0 text-primary font-bold text-sm">💡</span>
              <span>
                <strong className="text-textMain font-semibold">
                  Care tip:{' '}
                </strong>
                {nextPhase.tip}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* 4-Phase Progress Timeline Strip */}
      <div className="space-y-1.5 pt-0.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-textMuted block">
          Cycle Phases Timeline
        </span>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {phases.map((p) => {
            const isActive = p.status === 'active';
            const isCompleted = p.status === 'completed';

            let statusLabel = '';
            let statusBadgeClass = '';

            if (isActive) {
              statusLabel = 'Active Now';
              statusBadgeClass =
                'bg-primary text-white border-transparent font-bold';
            } else if (isCompleted) {
              statusLabel = 'Completed ✓';
              statusBadgeClass =
                'bg-emerald-50 text-emerald-700 border-emerald-200 font-medium';
            } else {
              statusLabel =
                p.daysUntil === 1 ? 'Tomorrow' : `In ${p.daysUntil}d`;
              statusBadgeClass =
                'bg-white text-textMuted border-pink-200 font-medium';
            }

            return (
              <div
                key={p.phase}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  isActive
                    ? 'bg-white border-primary shadow-xs ring-1 ring-primary/30'
                    : 'bg-background/60 border-pink-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-base">{p.icon}</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full border ${statusBadgeClass}`}
                  >
                    {statusLabel}
                  </span>
                </div>
                <p className="text-xs font-bold text-textMain truncate">
                  {p.name}
                </p>
                <p className="text-[10px] text-textMuted mt-0.5">
                  {p.startDate.slice(5)} to {p.endDate.slice(5)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Links Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-pink-100/70">
        <Link
          to={`/tips?phase=${tipsPhase}`}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-pink-200 bg-white hover:bg-pink-50 text-primary text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>🥗</span>
          <span>Prepare with {nextPhase.name} Nutrition →</span>
        </Link>

        <Link
          to="/assistant"
          className="min-h-[44px] px-3 py-2 rounded-xl border border-pink-200 bg-white hover:bg-pink-50 text-primary text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>🌸</span>
          <span>Ask Assistant About This Phase →</span>
        </Link>
      </div>
    </Card>
  );
}
