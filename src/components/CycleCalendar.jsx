import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { addMonths, format, subMonths } from 'date-fns';
import Card from './Card';
import PhaseBadge from './PhaseBadge';
import Button from './Button';
import { formatLocalDate, parseLocalDate } from '../utils/dateHelpers';
import { getFlowDetails, getMoodDetails, getSymptomDetails } from '../data/symptoms';
import {
  buildMonthlyCalendarGrid,
  CALENDAR_PHASE_META,
} from '../utils/historyHelpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * CycleCalendar component (Task 6.2)
 *
 * Interactive monthly calendar displaying cycle phases as colored dots,
 * logged/predicted period highlights, daily log indicators, and a
 * selected-day inspector panel.
 */
export default function CycleCalendar({
  periods = [],
  dailyLogs = [],
  avgCycleLength = 28,
  avgPeriodLength = 5,
  initialDate = null,
  className = '',
}) {
  const todayStr = formatLocalDate(new Date());
  const startingDate = initialDate ? parseLocalDate(initialDate) : new Date();

  const [viewDate, setViewDate] = useState(
    () => new Date(startingDate.getFullYear(), startingDate.getMonth(), 1)
  );
  const [selectedDateStr, setSelectedDateStr] = useState(
    initialDate ? formatLocalDate(initialDate) : todayStr
  );

  const year = viewDate.getFullYear();
  const monthIndex = viewDate.getMonth();
  const monthLabel = format(viewDate, 'MMMM yyyy');

  const gridDays = useMemo(
    () =>
      buildMonthlyCalendarGrid({
        year,
        monthIndex,
        periods,
        dailyLogs,
        avgCycleLength,
        avgPeriodLength,
        today: todayStr,
      }),
    [year, monthIndex, periods, dailyLogs, avgCycleLength, avgPeriodLength, todayStr]
  );

  const selectedCell =
    gridDays.find((d) => d.dateStr === selectedDateStr) ||
    gridDays.find((d) => d.isToday) ||
    gridDays.find((d) => d.isCurrentMonth) ||
    gridDays[0];

  function handlePrevMonth() {
    setViewDate((prev) => subMonths(prev, 1));
  }

  function handleNextMonth() {
    setViewDate((prev) => addMonths(prev, 1));
  }

  function handleGoToday() {
    const now = parseLocalDate(todayStr);
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateStr(todayStr);
  }

  const selectedFlow = selectedCell?.log ? getFlowDetails(selectedCell.log.flow) : null;
  const selectedMood = selectedCell?.log ? getMoodDetails(selectedCell.log.mood) : null;

  return (
    <Card className={`space-y-4 ${className}`}>
      {/* Month Header & Controls */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-pink-100">
        <div>
          <h2 className="text-sm sm:text-base font-bold font-heading text-textMain flex items-center gap-1.5">
            <span>📅</span>
            <span>{monthLabel}</span>
          </h2>
          <p className="text-[11px] text-textMuted">
            Tap any date to inspect cycle phase &amp; logs
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-background border border-pink-100 flex items-center justify-center text-textMain hover:bg-pink-50 transition-colors"
          >
            ←
          </button>
          <button
            type="button"
            onClick={handleGoToday}
            className="min-h-[44px] px-2.5 py-1 rounded-xl bg-background border border-pink-100 text-xs font-semibold text-primary hover:bg-pink-50 transition-colors"
          >
            Today
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-background border border-pink-100 flex items-center justify-center text-textMain hover:bg-pink-50 transition-colors"
          >
            →
          </button>
        </div>
      </div>

      {/* Weekday Column Headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-[10px] font-bold uppercase tracking-wider text-textMuted py-1"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Matrix */}
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`Calendar for ${monthLabel}`}>
        {gridDays.map((cell) => {
          const isSelected = selectedCell?.dateStr === cell.dateStr;
          const phaseMeta = cell.phase ? CALENDAR_PHASE_META[cell.phase] : null;

          let cellBg = 'bg-background/60 border-pink-100/70';
          if (!cell.isCurrentMonth) {
            cellBg = 'bg-transparent border-transparent opacity-45';
          } else if (cell.isPeriodDay) {
            cellBg = 'bg-rose-50/90 border-rose-200';
          } else if (cell.isPredictedPeriodDay) {
            cellBg = 'bg-pink-50/40 border-dashed border-primary/60';
          }

          const ariaParts = [cell.dateStr];
          if (phaseMeta) ariaParts.push(`${phaseMeta.label} phase`);
          if (cell.isPeriodDay) ariaParts.push('period day');
          if (cell.isPredictedPeriodDay) ariaParts.push('predicted period');
          if (cell.log) ariaParts.push('has daily log');

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => setSelectedDateStr(cell.dateStr)}
              aria-label={ariaParts.join(', ')}
              aria-pressed={isSelected}
              className={`min-h-[46px] p-1 rounded-xl border flex flex-col items-center justify-between transition-all relative focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary ${cellBg} ${
                isSelected
                  ? 'ring-2 ring-primary border-primary bg-primary-soft/50 font-bold shadow-xs'
                  : 'hover:border-pink-300'
              }`}
            >
              <span
                className={`text-xs leading-none mt-0.5 ${
                  cell.isToday
                    ? 'px-1.5 py-0.5 rounded-full bg-primary text-white font-bold text-[11px]'
                    : cell.isCurrentMonth
                    ? 'text-textMain font-medium'
                    : 'text-textMuted'
                }`}
              >
                {cell.dayOfMonth}
              </span>

              {/* Indicators row: phase dot + logged indicator */}
              <div className="flex items-center justify-center gap-1 pb-0.5 min-h-[10px]">
                {phaseMeta && (
                  <span
                    className={`w-2 h-2 rounded-full ${phaseMeta.dotClass}`}
                    title={`${phaseMeta.label} phase`}
                  />
                )}
                {cell.log && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-textMain"
                    title="Daily log recorded"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Phase & Indicator Legend (Text + Visual) */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-pink-50 text-[11px] text-textMuted">
        {Object.entries(CALENDAR_PHASE_META).map(([key, meta]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
            <span>{meta.label}</span>
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-textMain" />
          <span>Logged day</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded border border-dashed border-primary bg-pink-50/40" />
          <span>Predicted period</span>
        </span>
      </div>

      {/* Selected Day Inspector Panel */}
      {selectedCell && (
        <div className="bg-background rounded-xl p-3.5 border border-pink-100 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-textMuted block">
                Selected Date
              </span>
              <h3 className="text-sm font-bold font-heading text-textMain">
                {format(parseLocalDate(selectedCell.dateStr), 'EEE, MMM d, yyyy')}
                {selectedCell.isToday && (
                  <span className="ml-1.5 text-[10px] font-bold text-primary bg-primary-soft px-2 py-0.5 rounded-full">
                    Today
                  </span>
                )}
              </h3>
            </div>

            {selectedCell.phase ? (
              <PhaseBadge phase={selectedCell.phase} size="sm" />
            ) : (
              <span className="text-[11px] text-textMuted bg-surface px-2.5 py-0.5 rounded-full border border-pink-100">
                No phase data
              </span>
            )}
          </div>

          {selectedCell.isPredictedPeriodDay && (
            <p className="text-[11px] font-medium text-primary bg-primary-soft/50 px-2.5 py-1.5 rounded-lg border border-pink-200/70">
              📅 Estimated upcoming period window (prediction based on your cycle settings)
            </p>
          )}

          {selectedCell.log ? (
            <div className="bg-surface rounded-xl p-3 border border-pink-100/80 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                <span className="font-semibold text-textMain">
                  Flow: {selectedFlow?.icon} {selectedFlow?.label || 'None'}
                </span>
                {selectedMood && (
                  <span className="text-textMuted">
                    Mood: {selectedMood.emoji} {selectedMood.label}
                  </span>
                )}
                {typeof selectedCell.log.painScore === 'number' && (
                  <span className="font-semibold text-primary">
                    Pain: {selectedCell.log.painScore}/10
                  </span>
                )}
                {typeof selectedCell.log.waterGlasses === 'number' && (
                  <span className="text-textMuted">
                    💧 {selectedCell.log.waterGlasses} glasses
                  </span>
                )}
              </div>

              {Array.isArray(selectedCell.log.symptoms) &&
                selectedCell.log.symptoms.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {selectedCell.log.symptoms.map((symId) => {
                      const sym = getSymptomDetails(symId);
                      return (
                        <span
                          key={symId}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-background border border-pink-100 text-textMain"
                        >
                          {sym ? `${sym.icon} ${sym.label}` : symId}
                        </span>
                      );
                    })}
                  </div>
                )}

              {selectedCell.log.notes && (
                <p className="text-[11px] text-textMuted italic border-t border-pink-50 pt-1.5">
                  &ldquo;{selectedCell.log.notes}&rdquo;
                </p>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-textMuted">
              No daily log recorded for this date yet.
            </p>
          )}

          {!selectedCell.isFuture && (
            <div>
              <Link to="/log" className="block">
                <Button variant="secondary" fullWidth className="text-xs min-h-[44px]">
                  {selectedCell.log ? 'Edit Daily Log →' : 'Log Symptoms for Today / Past Date →'}
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
