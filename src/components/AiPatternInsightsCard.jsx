import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import { analyzeLogPatterns, buildPatternPayloadForAi } from '../utils/patternInsights';
import { hasAiConsent } from '../utils/aiContextBuilder';
import { formatLocalDate } from '../utils/dateHelpers';
import { generatePatternInsights } from '../services/ai';
import { reserveAiQuestion, updateAiConsent } from '../services/firestore';
import { SYMPTOM_OPTIONS, MOOD_OPTIONS } from '../data/symptoms';
import Card from './Card';
import Button from './Button';
import AiConsentModal from './AiConsentModal';
import AiMessageRenderer from './AiMessageRenderer';

const CACHE_KEY_PREFIX = 'period_tracker_ai_pattern_cache_';

function resolveItemLabel(id, type = 'symptom') {
  if (type === 'mood') {
    const match = MOOD_OPTIONS.find((m) => m.id === id);
    return match ? match.label : id.replace(/_/g, ' ');
  }
  const match = SYMPTOM_OPTIONS.find((s) => s.id === id) || MOOD_OPTIONS.find((m) => m.id === id);
  return match ? match.label : id.replace(/_/g, ' ');
}

function readCachedSummary(userId, language) {
  if (!userId || typeof window === 'undefined' || typeof window.localStorage?.getItem !== 'function') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.language !== language || typeof parsed.summary !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedSummary(userId, payload) {
  if (!userId || typeof window === 'undefined' || typeof window.localStorage?.setItem !== 'function') {
    return;
  }
  try {
    window.localStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * AiPatternInsightsCard - Combines deterministic log pattern analysis with
 * consent-gated, zero-PII Gemini pattern summarization (Task 7.1).
 */
export default function AiPatternInsightsCard({
  userId,
  profile,
  periods = [],
  dailyLogs = [],
  onConsentGranted,
}) {
  const { language, t } = useLanguage();

  const analysis = useMemo(
    () =>
      analyzeLogPatterns({
        periods,
        dailyLogs,
        avgCycleLength: profile?.avgCycleLength,
        avgPeriodLength: profile?.avgPeriodLength,
        dietPreference: profile?.dietPreference,
      }),
    [periods, dailyLogs, profile?.avgCycleLength, profile?.avgPeriodLength, profile?.dietPreference]
  );

  const [aiSummary, setAiSummary] = useState(null);
  const [cachedLogCount, setCachedLogCount] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [isSavingConsent, setIsSavingConsent] = useState(false);
  const [localConsented, setLocalConsented] = useState(false);

  // Sync cached summary when userId or language changes
  useEffect(() => {
    setLocalConsented(false);
    const cached = readCachedSummary(userId, language);
    if (cached) {
      setAiSummary(cached.summary);
      setCachedLogCount(cached.logCountSnapshot || 0);
    } else {
      setAiSummary(null);
      setCachedLogCount(0);
    }
    setErrorMsg(null);
  }, [userId, language]);

  const consented = localConsented || hasAiConsent(profile);

  async function runAiSummaryGeneration() {
    if (!userId || !analysis.hasEnoughData) return;

    const payload = buildPatternPayloadForAi(analysis);
    if (!payload) return;

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const todayStr = formatLocalDate(new Date());
      const reservation = await reserveAiQuestion(userId, todayStr);
      if (!reservation || !reservation.allowed) {
        setErrorMsg(t('insights.aiPatterns.limitReached'));
        return;
      }

      const generated = await generatePatternInsights({
        patternSummary: payload,
        language,
      });

      setAiSummary(generated);
      setCachedLogCount(analysis.totalLogs);
      writeCachedSummary(userId, {
        summary: generated,
        language,
        logCountSnapshot: analysis.totalLogs,
        updatedAt: Date.now(),
      });
    } catch (err) {
      if (err?.code === 'rate-limit') {
        setErrorMsg(t('insights.aiPatterns.limitReached'));
      } else {
        setErrorMsg(err?.message || t('insights.aiPatterns.errorFallback'));
      }
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleConsentApprove() {
    if (!userId) return;
    try {
      setIsSavingConsent(true);
      await updateAiConsent(userId, true);
      setLocalConsented(true);
      if (typeof onConsentGranted === 'function') {
        onConsentGranted();
      }
      setIsConsentModalOpen(false);
      await runAiSummaryGeneration();
    } catch {
      setErrorMsg(t('insights.aiPatterns.errorFallback'));
    } finally {
      setIsSavingConsent(false);
    }
  }

  const topMood = analysis.moodPatterns[0] || null;
  const { peakPainPhase } = analysis.phasePainSummary;
  const { avgWaterGlasses, avgSleepHours } = analysis.habitAverages;

  return (
    <Card className="space-y-4 border border-pink-100 dark:border-white/10">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-lg" aria-hidden="true">
              ✨
            </span>
            <h2 className="text-base font-bold font-heading text-textMain">
              {t('insights.aiPatterns.title')}
            </h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary-soft text-primary">
              {t('insights.aiPatterns.badge')}
            </span>
          </div>
          <p className="text-xs text-textMuted leading-relaxed">
            {t('insights.aiPatterns.subtitle')}
          </p>
        </div>
      </div>

      {/* Minimum log gate (< 5 logged days) */}
      {!analysis.hasEnoughData ? (
        <div className="space-y-3 bg-background/80 rounded-xl p-4 border border-pink-100/80 dark:border-white/10">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-textMain">
              {t('insights.aiPatterns.needMoreDataTitle')}
            </h3>
            <p className="text-xs text-textMuted leading-relaxed">
              {t('insights.aiPatterns.needMoreDataBody', { min: analysis.minRequiredLogs })}
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-textMain">
                {t('insights.aiPatterns.logsProgress', {
                  current: analysis.totalLogs,
                  min: analysis.minRequiredLogs,
                })}
              </span>
            </div>
            <div className="w-full bg-pink-100 dark:bg-white/10 rounded-full h-2 overflow-hidden">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((analysis.totalLogs / analysis.minRequiredLogs) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          <Link to="/log" className="block pt-1">
            <Button variant="secondary" fullWidth className="min-h-[44px] text-xs">
              {t('insights.aiPatterns.logNowCta')}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Deterministic Snapshot Bar */}
          <div className="text-xs font-semibold text-primary bg-primary-soft/40 px-3 py-2 rounded-xl flex items-center justify-between">
            <span>{t('insights.aiPatterns.logsAnalyzed', { count: analysis.totalLogs })}</span>
            {analysis.cyclesCovered > 0 && (
              <span className="text-[11px] text-textMuted font-medium">
                {analysis.cyclesCovered} {analysis.cyclesCovered === 1 ? 'cycle' : 'cycles'}
              </span>
            )}
          </div>

          {/* Pre-Period Recurring Timing Patterns */}
          {analysis.prePeriodPatterns.length > 0 && (
            <div className="bg-background/90 rounded-xl p-3 border border-pink-100/80 dark:border-white/10 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-textMuted block">
                {t('insights.aiPatterns.prePeriodHeader')}
              </span>
              <ul className="space-y-1.5 text-xs text-textMain">
                {analysis.prePeriodPatterns.map((item) => (
                  <li key={`${item.type}-${item.id}`} className="flex items-start gap-2">
                    <span className="text-primary font-bold mt-0.5">•</span>
                    <span>
                      {t('insights.aiPatterns.prePeriodItem', {
                        name: resolveItemLabel(item.id, item.type),
                        days: item.avgDaysBeforePeriod,
                        count: item.count,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Habit & Discomfort Stat Tiles */}
          {(topMood || peakPainPhase || avgWaterGlasses !== null || avgSleepHours !== null) && (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {topMood && (
                <div className="bg-background/80 rounded-xl p-2.5 border border-pink-100/70 dark:border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-textMuted block">
                    {t('insights.aiPatterns.topMoodLabel')}
                  </span>
                  <span className="font-bold text-textMain mt-0.5 block">
                    {resolveItemLabel(topMood.id, 'mood')}
                    {topMood.topPhase ? ` (${t(`phases.${topMood.topPhase}.short`)})` : ''}
                  </span>
                </div>
              )}

              {peakPainPhase && (
                <div className="bg-background/80 rounded-xl p-2.5 border border-pink-100/70 dark:border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-textMuted block">
                    {t('insights.aiPatterns.peakPainLabel')}
                  </span>
                  <span className="font-bold text-textMain mt-0.5 block">
                    {t(`phases.${peakPainPhase}.short`)}
                  </span>
                </div>
              )}

              {avgWaterGlasses !== null && (
                <div className="bg-background/80 rounded-xl p-2.5 border border-pink-100/70 dark:border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-textMuted block">
                    {t('insights.aiPatterns.avgWaterLabel')}
                  </span>
                  <span className="font-bold text-textMain mt-0.5 block">
                    {t('insights.aiPatterns.glassesPerDay', { count: avgWaterGlasses })}
                  </span>
                </div>
              )}

              {avgSleepHours !== null && (
                <div className="bg-background/80 rounded-xl p-2.5 border border-pink-100/70 dark:border-white/10">
                  <span className="text-[10px] uppercase tracking-wider text-textMuted block">
                    {t('insights.aiPatterns.avgSleepLabel')}
                  </span>
                  <span className="font-bold text-textMain mt-0.5 block">
                    {t('insights.aiPatterns.hoursPerNight', { count: avgSleepHours })}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Consent Gate or AI Summary Area */}
          {!consented ? (
            <div className="bg-primary-soft/30 rounded-xl p-3.5 border border-pink-200/70 dark:border-white/10 space-y-2.5">
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-textMain">
                  {t('insights.aiPatterns.consentPromptTitle')}
                </h3>
                <p className="text-[11px] text-textMuted leading-relaxed">
                  {t('insights.aiPatterns.consentPromptBody')}
                </p>
              </div>
              <Button
                variant="primary"
                fullWidth
                onClick={() => setIsConsentModalOpen(true)}
                className="min-h-[44px] text-xs"
              >
                {t('insights.aiPatterns.consentButton')}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {aiSummary && (
                <div className="bg-primary-soft/25 rounded-xl p-3.5 border border-pink-200/60 dark:border-white/10 space-y-2">
                  <h3 className="text-xs font-bold font-heading text-primary">
                    {t('insights.aiPatterns.aiSummaryHeading')}
                  </h3>
                  <AiMessageRenderer content={aiSummary} className="text-xs text-textMain" />
                  <p className="text-[10px] text-textMuted pt-1 border-t border-pink-100/80 dark:border-white/10">
                    {t('insights.aiPatterns.updatedNote', {
                      count: cachedLogCount || analysis.totalLogs,
                    })}
                  </p>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3"
                >
                  {errorMsg}
                </div>
              )}

              <Button
                variant={aiSummary ? 'secondary' : 'primary'}
                fullWidth
                onClick={runAiSummaryGeneration}
                disabled={isGenerating}
                className="min-h-[44px] text-xs"
              >
                {isGenerating
                  ? t('insights.aiPatterns.generatingButton')
                  : aiSummary
                  ? t('insights.aiPatterns.refreshButton')
                  : t('insights.aiPatterns.generateButton')}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Non-diagnostic disclaimer */}
      <p className="text-[11px] text-textMuted text-center pt-1 border-t border-pink-100/70 dark:border-white/10">
        {t('insights.aiPatterns.disclaimer')}
      </p>

      <AiConsentModal
        isOpen={isConsentModalOpen}
        onConsent={handleConsentApprove}
        onClose={() => setIsConsentModalOpen(false)}
        isSubmitting={isSavingConsent}
      />
    </Card>
  );
}
