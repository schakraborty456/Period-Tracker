import React, { useState } from 'react';
import Card from './Card';
import {
  WATER_GOAL_PRESETS,
  MAX_DAILY_WATER_GLASSES,
  clampWaterGlasses,
  loadSavedWaterGoal,
  saveWaterGoal,
  formatWaterVolume,
  calculateHydrationProgress,
  calculateWeeklyHydrationStats,
  getHydrationTip,
} from '../utils/hydrationHelpers';

/**
 * WaterTrackerCard component (Task 6.7)
 *
 * Reusable mobile-first hydration tracker supporting customizable daily glass goals,
 * ml/L progress visualization, quick-add presets (+1 glass / +500ml bottle),
 * 7-day hydration stats, and phase-specific hydration tips.
 */
export default function WaterTrackerCard({
  glasses = 0,
  onChange,
  onQuickSave = null,
  saving = false,
  error = '',
  phase = 'menstrual',
  recentLogs = null,
  showWeeklyStats = false,
  showTip = true,
  className = '',
}) {
  const [goalGlasses, setGoalGlasses] = useState(() => loadSavedWaterGoal());
  const [showGoalPicker, setShowGoalPicker] = useState(false);

  const safeGlasses = clampWaterGlasses(glasses);
  const progress = calculateHydrationProgress(safeGlasses, goalGlasses);
  const phaseTip = getHydrationTip(phase);
  const weeklyStats =
    showWeeklyStats && Array.isArray(recentLogs)
      ? calculateWeeklyHydrationStats(recentLogs, goalGlasses)
      : null;

  function applyWaterUpdate(nextValue) {
    const clamped = clampWaterGlasses(nextValue);
    if (onChange) {
      onChange(clamped);
    }
    if (onQuickSave) {
      onQuickSave(clamped);
    }
  }

  function handleSelectGoal(newGoal) {
    const saved = saveWaterGoal(newGoal);
    setGoalGlasses(saved);
    setShowGoalPicker(false);
  }

  return (
    <Card className={`space-y-3.5 ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-textMain flex items-center gap-1.5">
            <span>💧</span>
            <span>Water Intake</span>
          </h2>
          <p className="text-[11px] text-textMuted mt-0.5">
            Goal: {goalGlasses} glasses ({formatWaterVolume(goalGlasses)})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGoalPicker((prev) => !prev)}
            className="text-[11px] font-semibold text-primary hover:underline px-2 py-1 min-h-[44px] flex items-center rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
            aria-expanded={showGoalPicker}
            aria-label="Adjust daily water goal"
          >
            {showGoalPicker ? 'Done' : 'Edit Goal'}
          </button>

          <div className="text-right">
            <span
              className={`text-xs font-bold font-heading block ${
                progress.isGoalReached ? 'text-emerald-700' : 'text-primary'
              }`}
            >
              {safeGlasses} / {goalGlasses} glasses
            </span>
            <span className="text-[10px] text-textMuted block">
              Today {safeGlasses} of {goalGlasses} glasses
            </span>
            <span className="text-[10px] text-textMuted block">
              {formatWaterVolume(safeGlasses)}
            </span>
          </div>
        </div>
      </div>

      {/* Customizable Daily Goal Selector */}
      {showGoalPicker && (
        <div className="bg-background rounded-xl p-2.5 border border-pink-100 space-y-2">
          <span className="text-[11px] font-semibold text-textMain block">
            Choose daily hydration target (250 ml per glass):
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {WATER_GOAL_PRESETS.map((preset) => {
              const isSelected = goalGlasses === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectGoal(preset)}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border transition-colors flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-white text-textMain border-pink-100 hover:bg-pink-50'
                  }`}
                >
                  <span>{preset}</span>
                  <span className="text-[9px] opacity-85">
                    {((preset * 250) / 1000).toFixed(1)}L
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Progress Bar & Status Pill */}
      <div className="space-y-1.5">
        <div
          role="progressbar"
          aria-label="Daily water intake progress"
          aria-valuenow={safeGlasses}
          aria-valuemin={0}
          aria-valuemax={goalGlasses}
          className="w-full h-2.5 bg-pink-100/80 rounded-full overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              progress.isGoalReached ? 'bg-emerald-500' : 'bg-primary'
            }`}
            style={{ width: `${progress.percentage}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] gap-2">
          <span
            className={`font-medium flex items-center gap-1 ${
              progress.isGoalReached ? 'text-emerald-700 font-semibold' : 'text-textMuted'
            }`}
          >
            {progress.isGoalReached && <span>🎉</span>}
            <span>{progress.statusLabel}</span>
          </span>
          <span className="font-bold text-textMuted shrink-0">
            {progress.percentage}%
          </span>
        </div>
      </div>

      {/* Main Stepper + Interactive Glasses Row */}
      <div className="flex items-center justify-between bg-background p-2.5 sm:p-3 rounded-xl border border-pink-100/70 gap-2">
        <button
          type="button"
          onClick={() => applyWaterUpdate(safeGlasses - 1)}
          disabled={safeGlasses <= 0 || saving}
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-pink-100 flex items-center justify-center font-bold text-base text-textMain hover:bg-pink-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shadow-xs shrink-0"
          aria-label="Decrease water"
        >
          −
        </button>

        <div className="flex items-center gap-1 flex-wrap justify-center px-1">
          {[...Array(goalGlasses)].map((_, idx) => (
            <button
              key={idx}
              type="button"
              disabled={saving}
              onClick={() => {
                // Tapping the current last filled glass toggles down by 1; otherwise sets to idx + 1
                const nextVal = safeGlasses === idx + 1 ? idx : idx + 1;
                applyWaterUpdate(nextVal);
              }}
              className={`min-h-[44px] min-w-[30px] sm:min-w-[34px] flex items-center justify-center text-lg sm:text-xl transition-transform hover:scale-110 disabled:opacity-60 ${
                idx < safeGlasses ? 'opacity-100' : 'opacity-20 grayscale'
              }`}
              title={`Glass ${idx + 1} (${(idx + 1) * 250} ml)`}
              aria-label={`Water glass ${idx + 1}`}
            >
              💧
            </button>
          ))}
          {safeGlasses > goalGlasses && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shadow-xs">
              +{safeGlasses - goalGlasses}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => applyWaterUpdate(safeGlasses + 1)}
          disabled={safeGlasses >= MAX_DAILY_WATER_GLASSES || saving}
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-pink-100 flex items-center justify-center font-bold text-base text-textMain hover:bg-pink-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shadow-xs shrink-0"
          aria-label="Increase water"
        >
          +
        </button>
      </div>

      {/* Quick Presets Row */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          disabled={safeGlasses >= MAX_DAILY_WATER_GLASSES || saving}
          onClick={() => applyWaterUpdate(safeGlasses + 1)}
          className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-pink-200 bg-white hover:bg-pink-50 text-xs font-semibold text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
        >
          +1 Glass (250ml)
        </button>

        <button
          type="button"
          disabled={safeGlasses >= MAX_DAILY_WATER_GLASSES || saving}
          onClick={() => applyWaterUpdate(safeGlasses + 2)}
          className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-pink-200 bg-white hover:bg-pink-50 text-xs font-semibold text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
        >
          +500ml Bottle (+2)
        </button>

        {safeGlasses > 0 && (
          <button
            type="button"
            disabled={saving}
            onClick={() => applyWaterUpdate(0)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-pink-100 bg-background hover:bg-pink-50 text-xs font-medium text-textMuted hover:text-textMain transition-colors disabled:opacity-40"
            aria-label="Reset water intake to 0"
          >
            Reset
          </button>
        )}
      </div>

      {/* Sync / Error messages for Quick Save */}
      {saving && (
        <p className="text-[11px] text-primary font-medium text-right">
          Saving hydration log...
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900"
        >
          {error}
        </div>
      )}

      {/* 7-Day Weekly Hydration Summary (when logs passed) */}
      {weeklyStats && weeklyStats.daysLogged > 0 && (
        <div className="bg-background/80 rounded-xl p-2.5 border border-pink-100/80 flex items-center justify-between gap-2 flex-wrap text-[11px]">
          <span className="font-semibold text-textMain">
            Last 7 days avg:{' '}
            <strong className="text-primary">{weeklyStats.avgGlassesPerDay}</strong> glasses/day
          </span>
          <span className="text-textMuted">
            Goal met: <strong className="text-textMain">{weeklyStats.goalMetDays}</strong> day
            {weeklyStats.goalMetDays === 1 ? '' : 's'}
            {weeklyStats.streakDays > 0 && (
              <span className="ml-1.5 text-emerald-700 font-semibold">
                • {weeklyStats.streakDays}d streak
              </span>
            )}
          </span>
        </div>
      )}

      {/* Phase-Specific Hydration Tip */}
      {showTip && phaseTip && (
        <div className="bg-pink-50/50 border border-pink-100 rounded-xl p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-primary flex items-center gap-1">
              <span>💦</span>
              <span>{phaseTip.title}</span>
            </span>
            <span className="text-[10px] text-textMuted bg-white px-2 py-0.5 rounded-full border border-pink-100">
              {phaseTip.reviewStatus}
            </span>
          </div>
          <p className="text-[11px] text-textMuted leading-relaxed">
            {phaseTip.tip}
          </p>
        </div>
      )}
    </Card>
  );
}
