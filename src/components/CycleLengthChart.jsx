import React from 'react';
import { Link } from 'react-router-dom';
import Card from './Card';
import Button from './Button';
import {
  buildCycleLengthSeries,
  MIN_NORMAL_CYCLE_DAYS,
  MAX_NORMAL_CYCLE_DAYS,
} from '../utils/historyHelpers';

/**
 * CycleLengthChart component (Task 6.2)
 *
 * Renders an accessible responsive SVG bar & average reference chart of completed
 * menstrual cycle lengths, highlighting typical (21–38d) vs irregular cycles.
 */
export default function CycleLengthChart({ periods = [], className = '' }) {
  const { cycles, averageLength, minLength, maxLength } =
    buildCycleLengthSeries(periods, 12);

  if (cycles.length === 0) {
    return (
      <Card className={`space-y-3 text-center py-6 ${className}`}>
        <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center text-2xl mx-auto">
          📊
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold font-heading text-textMain">
            Cycle Length Graph
          </h2>
          <p className="text-xs text-textMuted max-w-xs mx-auto leading-relaxed">
            Record at least <strong>2 period start dates</strong> to visualize your cycle length trend and stability over time.
          </p>
        </div>
        <div className="pt-1">
          <Link to="/log" className="inline-block">
            <Button variant="secondary" className="text-xs min-h-[44px]">
              📝 Log Period Dates →
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  // Responsive SVG geometry
  const svgWidth = 420;
  const svgHeight = 200;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 24;
  const padBottom = 38;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const yMin = 10;
  const yMax = Math.max(46, maxLength + 6);
  const ySpan = yMax - yMin;

  const yToSvg = (days) => {
    const ratio = (days - yMin) / ySpan;
    return padTop + plotHeight - ratio * plotHeight;
  };

  const normalBandTop = yToSvg(MAX_NORMAL_CYCLE_DAYS);
  const normalBandBottom = yToSvg(MIN_NORMAL_CYCLE_DAYS);
  const avgY = yToSvg(averageLength);

  const slotWidth = plotWidth / Math.max(1, cycles.length);
  const barWidth = Math.min(34, Math.max(16, slotWidth * 0.56));

  return (
    <Card className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-pink-100">
        <div>
          <h2 className="text-sm sm:text-base font-bold font-heading text-textMain flex items-center gap-1.5">
            <span>📈</span>
            <span>Cycle Length History</span>
          </h2>
          <p className="text-[11px] text-textMuted">
            Last {cycles.length} completed cycle{cycles.length > 1 ? 's' : ''} (typical: 21–38 days)
          </p>
        </div>

        <span className="text-xs font-bold text-primary bg-primary-soft px-2.5 py-1 rounded-full">
          Avg: {averageLength}d
        </span>
      </div>

      {/* SVG Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[300px]"
          role="img"
          aria-label={`Cycle length graph showing ${cycles.length} completed cycles with average ${averageLength} days`}
        >
          {/* Typical 21–38 day shaded band */}
          <rect
            x={padLeft}
            y={normalBandTop}
            width={plotWidth}
            height={Math.max(0, normalBandBottom - normalBandTop)}
            fill="#6CC299"
            fillOpacity="0.14"
            rx="4"
          />

          {/* Reference boundary lines (21d, 38d) */}
          <line
            x1={padLeft}
            y1={normalBandBottom}
            x2={svgWidth - padRight}
            y2={normalBandBottom}
            stroke="#6CC299"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
          />
          <line
            x1={padLeft}
            y1={normalBandTop}
            x2={svgWidth - padRight}
            y2={normalBandTop}
            stroke="#6CC299"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
          />

          {/* Y-axis labels */}
          <text
            x={padLeft - 6}
            y={normalBandTop + 4}
            textAnchor="end"
            fontSize="9"
            fill="#7A6A7C"
          >
            38d
          </text>
          <text
            x={padLeft - 6}
            y={normalBandBottom + 4}
            textAnchor="end"
            fontSize="9"
            fill="#7A6A7C"
          >
            21d
          </text>

          {/* Average dashed line */}
          <line
            x1={padLeft}
            y1={avgY}
            x2={svgWidth - padRight}
            y2={avgY}
            stroke="#E11D74"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* Cycle Bars */}
          {cycles.map((c, idx) => {
            const centerX = padLeft + slotWidth * idx + slotWidth / 2;
            const barTop = yToSvg(c.length);
            const barBottom = padTop + plotHeight;
            const barHeight = Math.max(6, barBottom - barTop);
            const barColor = c.isIrregular ? '#F5A524' : '#E11D74';

            return (
              <g key={`${c.startDate}-${idx}`}>
                <rect
                  x={centerX - barWidth / 2}
                  y={barTop}
                  width={barWidth}
                  height={barHeight}
                  rx="6"
                  fill={barColor}
                  fillOpacity="0.88"
                />
                <text
                  x={centerX}
                  y={barTop - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={c.isIrregular ? '#B45309' : '#E11D74'}
                >
                  {c.length}d
                </text>
                <text
                  x={centerX}
                  y={barBottom + 14}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#7A6A7C"
                >
                  {c.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chart Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-textMuted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-[#E11D74]" />
          <span>Typical (21–38d)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-[#F5A524]" />
          <span>Outside typical range</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded bg-[#6CC299]/25 border border-[#6CC299]/60" />
          <span>Healthy reference band (21–38d)</span>
        </span>
      </div>

      {/* Accessible Text Summary for Screen Readers & Quick Reading */}
      <p className="text-xs text-textMuted bg-background/80 rounded-xl px-3 py-2 border border-pink-100/70 leading-relaxed">
        {`Showing ${cycles.length} completed ${cycles.length > 1 ? 'cycles' : 'cycle'}: shortest ${minLength}d, longest ${maxLength}d, average ${averageLength}d. Typical adult cycle range is ${MIN_NORMAL_CYCLE_DAYS} to ${MAX_NORMAL_CYCLE_DAYS} days.`}
      </p>

      {/* Summary Stats Grid */}
      <div className="grid grid-cols-3 gap-2 text-xs pt-1">
        <div className="bg-background rounded-xl p-2.5 border border-pink-100/80 text-center">
          <span className="text-[10px] uppercase tracking-wider text-textMuted block">
            Average
          </span>
          <span className="font-bold text-primary text-sm block mt-0.5">
            {averageLength} days
          </span>
        </div>
        <div className="bg-background rounded-xl p-2.5 border border-pink-100/80 text-center">
          <span className="text-[10px] uppercase tracking-wider text-textMuted block">
            Shortest
          </span>
          <span className="font-bold text-textMain text-sm block mt-0.5">
            {minLength} days
          </span>
        </div>
        <div className="bg-background rounded-xl p-2.5 border border-pink-100/80 text-center">
          <span className="text-[10px] uppercase tracking-wider text-textMuted block">
            Longest
          </span>
          <span className="font-bold text-textMain text-sm block mt-0.5">
            {maxLength} days
          </span>
        </div>
      </div>
    </Card>
  );
}
