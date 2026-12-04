import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import {
  getUserProfile,
  getUserPeriods,
  getUserDailyLogs,
  saveDailyLog,
  getUpcomingDoctorVisit,
  updateDoctorVisitStatus,
} from '../services/firestore';
import {
  calculateCycleSummary,
  getCycleLengthsFromPeriods,
  getPhaseDetails,
} from '../utils/cycleCalculator';
import { detectRedFlagEscalation } from '../utils/redFlagDetection';
import { formatLocalDate } from '../utils/dateHelpers';
import Button from '../components/Button';
import Card from '../components/Card';
import PhaseBadge from '../components/PhaseBadge';
import CycleRing from '../components/CycleRing';
import BottomNav from '../components/BottomNav';
import TodayNutritionCard from '../components/TodayNutritionCard';
import LatePeriodCard from '../components/LatePeriodCard';
import DisclaimerBanner from '../components/DisclaimerBanner';
import RecentLogsCard from '../components/RecentLogsCard';
import RedFlagEscalationCard from '../components/RedFlagEscalationCard';
import UpcomingDoctorVisitCard from '../components/UpcomingDoctorVisitCard';
import PhaseCountdownCard from '../components/PhaseCountdownCard';
import WaterTrackerCard from '../components/WaterTrackerCard';
import IrregularCycleAlert from '../components/IrregularCycleAlert';
import ThemeToggle from '../components/ThemeToggle';
import LanguageToggle from '../components/LanguageToggle';
import DoctorVisitModal from '../components/DoctorVisitModal';

export default function Dashboard() {
  const { currentUser, logout } = useAuth();
  const { t } = useLanguage();
  const [profile, setProfile] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [allLogs, setAllLogs] = useState([]);
  const [upcomingVisit, setUpcomingVisit] = useState(null);
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState(null);
  const [prefilledReason, setPrefilledReason] = useState('');
  const [savingWater, setSavingWater] = useState(false);
  const [waterError, setWaterError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    async function loadUserData() {
      if (!currentUser) return;
      try {
        setLoading(true);
        const [userProf, userPeriods, userLogs, userVisit] = await Promise.all([
          getUserProfile(currentUser.uid),
          getUserPeriods(currentUser.uid),
          getUserDailyLogs(currentUser.uid, 60),
          getUpcomingDoctorVisit(currentUser.uid),
        ]);
        setProfile(userProf);
        setPeriods(userPeriods || []);
        setAllLogs(userLogs || []);
        setRecentLogs((userLogs || []).slice(0, 5));
        setUpcomingVisit(userVisit || null);
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Error loading user data from Firestore:', err?.code || 'unknown');
        }
      } finally {
        setLoading(false);
      }
    }

    loadUserData();
  }, [currentUser]);

  function handleOpenScheduleModal(redFlagOrVisit = null) {
    if (redFlagOrVisit && redFlagOrVisit.status) {
      // Editing existing visit
      setEditingVisit(redFlagOrVisit);
      setPrefilledReason('');
    } else if (redFlagOrVisit && redFlagOrVisit.title) {
      // Triggered from red flag
      setEditingVisit(null);
      setPrefilledReason(`Consultation: ${redFlagOrVisit.title}`);
    } else {
      setEditingVisit(null);
      setPrefilledReason('Gynecological Routine Check-up');
    }
    setIsVisitModalOpen(true);
  }

  async function handleCompleteDoctorVisit(visit) {
    if (!currentUser || !visit?.id) return;
    try {
      await updateDoctorVisitStatus(currentUser.uid, visit.id, 'completed');
      setUpcomingVisit(null);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Failed to complete doctor visit:', err?.code || 'unknown');
      }
    }
  }

  async function handleLogout() {
    try {
      setLoggingOut(true);
      await logout();
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Failed to log out:', err?.code || 'unknown');
      }
    } finally {
      setLoggingOut(false);
    }
  }

  const dietLabels = {
    'non-veg': '🍗 Non-Vegetarian',
    veg: '🥗 Vegetarian',
    eggetarian: '🥚 Eggetarian',
  };

  const cycleLengths = getCycleLengthsFromPeriods(periods);
  const cycleSummary =
    periods[0]?.startDate && profile
      ? calculateCycleSummary(
        periods[0].startDate,
        {
          cycleLength: profile.avgCycleLength,
          cycleHistory: cycleLengths.length > 0 ? cycleLengths : [profile.avgCycleLength],
        },
        profile.avgPeriodLength
      )
      : null;

  // Red-flag clinical escalation detection (Task 6.2f: no period 90d, bleeding >7d, severe pain)
  const todayStr = formatLocalDate(new Date());
  const todayLog = allLogs.find((log) => log && log.date === todayStr) || null;
  const todayWaterGlasses =
    typeof todayLog?.waterGlasses === 'number' ? todayLog.waterGlasses : 0;

  async function handleQuickWaterSave(nextGlasses) {
    if (!currentUser) return;
    const prevLogs = allLogs;
    const mergedTodayLog = {
      flow: todayLog?.flow || 'none',
      mood: todayLog?.mood || '',
      symptoms: Array.isArray(todayLog?.symptoms) ? todayLog.symptoms : [],
      painScore: todayLog?.painScore ?? null,
      sleepHours: todayLog?.sleepHours ?? null,
      weight: todayLog?.weight ?? null,
      waterGlasses: nextGlasses,
      notes: todayLog?.notes || '',
    };

    const nextAllLogs = todayLog
      ? allLogs.map((l) => (l.date === todayStr ? { ...l, waterGlasses: nextGlasses } : l))
      : [{ date: todayStr, ...mergedTodayLog }, ...allLogs];

    setWaterError('');
    setAllLogs(nextAllLogs);
    setRecentLogs(nextAllLogs.slice(0, 5));

    try {
      setSavingWater(true);
      await saveDailyLog(currentUser.uid, todayStr, mergedTodayLog);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Failed to update quick water intake:', err?.code || 'unknown');
      }
      setAllLogs(prevLogs);
      setRecentLogs(prevLogs.slice(0, 5));
      setWaterError('Could not save your water update. Please try again.');
    } finally {
      setSavingWater(false);
    }
  }

  const redFlagEscalation = detectRedFlagEscalation({
    periods,
    dailyLogs: allLogs,
    today: todayStr,
  });

  // Phase breakdown calculations for current cycle
  const totalDays = cycleSummary?.effectiveCycleLength || profile?.avgCycleLength || 28;
  const periodDays = profile?.avgPeriodLength || 5;
  const ovulationDay = Math.max(periodDays + 2, totalDays + 1 - 14);
  const ovStart = Math.max(periodDays + 1, ovulationDay - 1);
  const ovEnd = Math.min(totalDays, ovulationDay + 1);

  const phaseBreakdown = [
    {
      key: 'menstrual',
      name: 'Menstrual',
      icon: '🩸',
      days: `Days 1–${periodDays}`,
      color: '#E85D75',
      badgeBg: '#FDE7F0',
    },
    {
      key: 'follicular',
      name: 'Follicular',
      icon: '🌱',
      days: `Days ${periodDays + 1}–${Math.max(periodDays + 1, ovStart - 1)}`,
      color: '#6CC299',
      badgeBg: '#E8F7F0',
    },
    {
      key: 'ovulation',
      name: 'Ovulation',
      icon: '✨',
      days: `Days ${ovStart}–${ovEnd}`,
      color: '#F7C948',
      badgeBg: '#FEF8E7',
    },
    {
      key: 'luteal',
      name: 'Luteal',
      icon: '🌙',
      days: `Days ${ovEnd + 1}–${totalDays}`,
      color: '#9B8AE0',
      badgeBg: '#F2F0FB',
    },
  ];

  return (
    <div className="min-h-screen bg-background text-textMain px-4 pt-6 pb-24 md:pb-12">
      <div className="max-w-xl mx-auto space-y-5">
        {/* Top Header */}
        <header className="flex items-center justify-between pb-3 border-b border-pink-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 bg-primary-soft text-primary rounded-xl flex items-center justify-center text-xl shadow-xs">
              🌸
            </div>
            <div>
              <h1 className="text-lg font-bold font-heading text-textMain leading-tight">
                {t('common.appName')}
              </h1>
              <p className="text-xs text-textMuted">{t('common.appSubtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <LanguageToggle />
            <ThemeToggle />
            <Button
              variant="ghost"
              onClick={handleLogout}
              loading={loggingOut}
              className="text-xs !min-h-[44px] !px-2.5 sm:!px-3"
            >
              {t('common.signOut')}
            </Button>
          </div>
        </header>

        {/* Loading state */}
        {loading ? (
          <Card className="text-center p-8">
            <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-textMuted">{t('dashboard.loadingDetails')}</p>
          </Card>
        ) : profile ? (
          <>
            {/* HERO PHASE CARD WITH CYCLE RING (Task 3.2 Core) */}
            {cycleSummary && (
              <Card className="relative overflow-hidden space-y-5">
                {/* Background Ambient Glow matching current phase */}
                <div
                  className="absolute -top-12 -right-12 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-25 transition-all duration-500"
                  style={{ backgroundColor: cycleSummary.phaseDetails.color }}
                />

                {/* Top Badge Row */}
                <div className="flex items-center justify-between relative z-10">
                  <PhaseBadge phase={cycleSummary.currentPhase} size="md" />
                  <span className="text-xs font-semibold text-textMuted bg-background px-3 py-1 rounded-full border border-pink-100">
                    Day {cycleSummary.cycleDay} of {cycleSummary.effectiveCycleLength}
                  </span>
                </div>

                {/* Center Visual: The Cycle Ring */}
                <div className="flex justify-center py-2 relative z-10">
                  <CycleRing
                    cycleDay={cycleSummary.cycleDay}
                    cycleLength={cycleSummary.effectiveCycleLength}
                    periodLength={profile.avgPeriodLength}
                    currentPhase={cycleSummary.currentPhase}
                    isLate={cycleSummary.isLate}
                    daysLate={cycleSummary.daysLate}
                    daysUntilNextPeriod={cycleSummary.daysUntilNextPeriod}
                    size={220}
                  />
                </div>

                {/* Status Heading & Description */}
                <div className="text-center relative z-10">
                  <h2 className="text-xl sm:text-2xl font-bold font-heading text-textMain">
                    {cycleSummary.isLate
                      ? t('dashboard.heroLate', {
                        days: cycleSummary.daysLate,
                        unit:
                          cycleSummary.daysLate > 1
                            ? t('common.days')
                            : t('common.day'),
                      })
                      : cycleSummary.daysUntilNextPeriod === 0
                        ? t('dashboard.heroToday')
                        : t('dashboard.heroCountdown', {
                          days: cycleSummary.daysUntilNextPeriod,
                        })}
                  </h2>
                  <p className="text-xs text-textMuted mt-1.5 max-w-md mx-auto leading-relaxed">
                    {t(`phases.${cycleSummary.currentPhase}.description`)}
                  </p>
                </div>

                {/* Next Period & Ovulation Estimates Grid */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-pink-50 text-xs relative z-10">
                  <div className="bg-background rounded-xl p-3 border border-pink-100/70">
                    <span className="text-textMuted block text-[11px] uppercase tracking-wider font-medium">
                      {t('dashboard.expectedPeriod')}
                    </span>
                    <span className="font-bold text-primary text-sm mt-0.5 block">
                      {cycleSummary.isIrregular && cycleSummary.predictedPeriodRange
                        ? `${t('common.around')} ${cycleSummary.predictedPeriodRange.earliestDate} – ${cycleSummary.predictedPeriodRange.latestDate}`
                        : `${t('common.around')} ${cycleSummary.nextPeriodDate}`}
                    </span>
                  </div>
                  <div className="bg-background rounded-xl p-3 border border-pink-100/70">
                    <span className="text-textMuted block text-[11px] uppercase tracking-wider font-medium">
                      {t('dashboard.fertileWindow')}
                    </span>
                    <span className="font-bold text-textMain text-sm mt-0.5 block">
                      {cycleSummary.fertileWindow.startDate} – {cycleSummary.fertileWindow.endDate}
                    </span>
                  </div>
                </div>

                {/* Quick Log Button (Phase 4 integration placeholder) */}
                <div className="pt-1 relative z-10">
                  <Link to="/log" className="block">
                    <Button variant="primary" fullWidth className="shadow-sm">
                      <span>🌸</span>
                      <span>{t('dashboard.logDailyButton')}</span>
                    </Button>
                  </Link>
                </div>

                {/* Calculation method indicator */}
                {cycleSummary.isAveraged && (
                  <div className="text-[11px] text-textMuted bg-background px-3 py-1.5 rounded-lg border border-pink-100/80 flex items-center justify-between">
                    <span>{t('dashboard.calculationLogic')}</span>
                    <span className="font-medium text-textMain">
                      {t('dashboard.last3Average', {
                        days: cycleSummary.effectiveCycleLength,
                      })}
                    </span>
                  </div>
                )}
              </Card>
            )}

            {/* UPCOMING DOCTOR VISIT CARD (Task 6.2f) */}
            {upcomingVisit && (
              <UpcomingDoctorVisitCard
                visit={upcomingVisit}
                onEdit={handleOpenScheduleModal}
                onComplete={handleCompleteDoctorVisit}
              />
            )}

            {/* RED-FLAG CLINICAL ESCALATION PROMPT (Task 6.2f) */}
            {redFlagEscalation.hasRedFlag && (
              <RedFlagEscalationCard
                redFlag={redFlagEscalation.primaryEscalation}
                onScheduleReminder={handleOpenScheduleModal}
              />
            )}

            {/* LATE PERIOD NOTICE & REASSURANCE (Task 3.5) */}
            {cycleSummary?.isLate && (
              <LatePeriodCard
                daysLate={cycleSummary.daysLate}
                expectedDate={cycleSummary.nextPeriodDate}
              />
            )}

            {/* Irregular Cycle Alert (Task 6.8) */}
            {cycleSummary?.isIrregular && (
              <IrregularCycleAlert
                cycleSummary={cycleSummary}
                variant="dashboard"
              />
            )}

            {/* IN-APP CYCLE PHASE COUNTDOWN & REMINDER CARD (Task 6.6) */}
            {cycleSummary && (
              <PhaseCountdownCard
                cycleSummary={cycleSummary}
                lastPeriodStartDate={periods[0]?.startDate}
                cycleLength={profile.avgCycleLength}
                periodLength={profile.avgPeriodLength}
              />
            )}

            {/* TODAY'S NUTRITION & SELF-CARE GUIDE (Task 3.3) */}
            <TodayNutritionCard
              phase={cycleSummary?.currentPhase || 'menstrual'}
              dietPreference={profile.dietPreference || 'non-veg'}
            />

            {/* QUICK WATER TRACKER & 7-DAY HYDRATION SUMMARY (Task 6.7) */}
            <WaterTrackerCard
              glasses={todayWaterGlasses}
              onQuickSave={handleQuickWaterSave}
              saving={savingWater}
              error={waterError}
              phase={cycleSummary?.currentPhase || 'menstrual'}
              recentLogs={allLogs}
              showWeeklyStats={true}
            />

            {/* RECENT DAILY LOGS & SYMPTOMS (Task 4.4) */}
            <RecentLogsCard logs={recentLogs} loading={loading} />

            {/* HEALTH INSIGHTS & RISK SCREENING CARD (Task 6.2c) */}
            <Card className="space-y-3 bg-gradient-to-r from-pink-50/60 to-purple-50/40 border border-pink-100">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center text-xl">
                    🔍
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-white px-2 py-0.5 rounded-full border border-pink-200">
                      Health Screening
                    </span>
                    <h3 className="text-sm font-bold font-heading text-textMain mt-0.5">
                      Cycle Insights & Risk Patterns
                    </h3>
                  </div>
                </div>
              </div>
              <p className="text-xs text-textMuted leading-relaxed">
                Review pattern screening for PCOS, anemia, pain intensity, and cycle irregularity to discuss with your doctor.
              </p>
              <div className="pt-1 grid grid-cols-2 gap-2">
                <Link to="/insights" className="block">
                  <Button variant="secondary" fullWidth className="text-xs min-h-[44px]">
                    Open Insights →
                  </Button>
                </Link>
                <Link to="/report" className="block">
                  <Button
                    variant="ghost"
                    fullWidth
                    className="text-xs min-h-[44px] border border-pink-200 bg-white hover:bg-pink-50 text-primary font-semibold"
                  >
                    📋 Doctor Report
                  </Button>
                </Link>
              </div>
            </Card>

            {/* 4 PHASES BREAKDOWN STRIP */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold font-heading uppercase tracking-wider text-textMuted">
                  Cycle Phases Breakdown
                </h3>
                <span className="text-xs text-textMuted font-medium">
                  Total: {totalDays} days
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {phaseBreakdown.map((p) => {
                  const isActive = cycleSummary?.currentPhase === p.key;
                  return (
                    <div
                      key={p.key}
                      className={`p-3 rounded-xl border transition-all ${isActive
                          ? 'border-primary bg-primary-soft/40 shadow-xs ring-1 ring-primary/30'
                          : 'border-pink-100/80 bg-background/50'
                        }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-base">{p.icon}</span>
                        {isActive && (
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider bg-white px-1.5 py-0.5 rounded border border-pink-200">
                            Now
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-textMain">{p.name}</p>
                      <p className="text-[11px] text-textMuted mt-0.5">{p.days}</p>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Profile Baseline Card */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-100">
                  <span>✓</span>
                  <span>Baseline Profile</span>
                </span>
                <span className="text-xs text-textMuted truncate max-w-[180px]">
                  {profile.name || currentUser?.email}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-background rounded-xl p-3 border border-pink-100/70">
                  <span className="text-textMuted block text-[11px] uppercase tracking-wider font-medium">
                    Typical Cycle
                  </span>
                  <span className="font-bold text-primary text-base mt-0.5 block">
                    {profile.avgCycleLength} <span className="text-xs font-normal text-textMuted">days</span>
                  </span>
                </div>

                <div className="bg-background rounded-xl p-3 border border-pink-100/70">
                  <span className="text-textMuted block text-[11px] uppercase tracking-wider font-medium">
                    Period Bleeding
                  </span>
                  <span className="font-bold text-primary text-base mt-0.5 block">
                    {profile.avgPeriodLength} <span className="text-xs font-normal text-textMuted">days</span>
                  </span>
                </div>

                <div className="bg-background rounded-xl p-3 border border-pink-100/70">
                  <span className="text-textMuted block text-[11px] uppercase tracking-wider font-medium">
                    Diet Choice
                  </span>
                  <span className="font-semibold text-textMain text-xs mt-1 block">
                    {dietLabels[profile.dietPreference] || profile.dietPreference}
                  </span>
                </div>

                <div className="bg-background rounded-xl p-3 border border-pink-100/70">
                  <span className="text-textMuted block text-[11px] uppercase tracking-wider font-medium">
                    Last Period Start
                  </span>
                  <span className="font-semibold text-textMain text-xs mt-1 block">
                    {periods[0]?.startDate || 'Recorded'}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <Link to="/onboarding" className="block">
                  <Button variant="secondary" fullWidth className="text-xs">
                    Update Cycle Details
                  </Button>
                </Link>
              </div>
            </Card>
          </>
        ) : (
          /* Onboarding Required Card */
          <Card className="space-y-4 text-center py-8">
            <div className="w-14 h-14 bg-primary-soft text-primary rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-xs">
              🌸
            </div>

            <h2 className="text-xl font-bold font-heading text-textMain">
              {t('dashboard.onboardingTitle')}
            </h2>

            <p className="text-textMuted text-sm leading-relaxed max-w-sm mx-auto">
              {t('dashboard.onboardingDesc')}
            </p>

            <div className="pt-2">
              <Link to="/onboarding" className="inline-block w-full max-w-xs">
                <Button variant="primary" fullWidth>
                  {t('dashboard.startOnboarding')}
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {/* Cycle History & Calendar Entry Card (Task 6.2) */}
        <Card className="p-3.5 border border-pink-100 bg-surface flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center text-lg shrink-0">
              📅
            </div>
            <div>
              <h4 className="text-xs font-bold font-heading text-textMain">
                {t('dashboard.historyCardTitle')}
              </h4>
              <p className="text-[11px] text-textMuted leading-normal">
                {t('dashboard.historyCardDesc')}
              </p>
            </div>
          </div>
          <Link
            to="/history"
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-primary hover:bg-pink-50 transition-colors flex items-center shrink-0 border border-pink-200/70 bg-white shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>{t('common.view')}</span>
          </Link>
        </Card>

        {/* Educational Conditions Library Entry Card (Task 6.2l) */}
        <Card className="p-3.5 border border-pink-100 bg-surface flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center text-lg shrink-0">
              📚
            </div>
            <div>
              <h4 className="text-xs font-bold font-heading text-textMain">
                {t('dashboard.conditionsCardTitle')}
              </h4>
              <p className="text-[11px] text-textMuted leading-normal">
                {t('dashboard.conditionsCardDesc')}
              </p>
            </div>
          </div>
          <Link
            to="/conditions"
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-primary hover:bg-pink-50 transition-colors flex items-center shrink-0 border border-pink-200/70 bg-white shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>{t('common.explore')}</span>
          </Link>
        </Card>

        {/* AI Assistant Entry Card (Task 6.5a) */}
        <Card className="p-3.5 border border-pink-100 bg-surface flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center text-lg shrink-0">
              🌸
            </div>
            <div>
              <h4 className="text-xs font-bold font-heading text-textMain">
                {t('dashboard.assistantCardTitle')}
              </h4>
              <p className="text-[11px] text-textMuted leading-normal">
                {t('dashboard.assistantCardDesc')}
              </p>
            </div>
          </div>
          <Link
            to="/assistant"
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold text-primary hover:bg-pink-50 transition-colors flex items-center shrink-0 border border-pink-200/70 bg-white shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Open AI Assistant"
          >
            <span>{t('common.ask')}</span>
          </Link>
        </Card>

        {/* MANDATORY MEDICAL DISCLAIMER BANNER (Task 3.5 & PRD Section 12) */}
        <DisclaimerBanner variant="footer" className="mt-4" />
      </div>

      {/* Doctor Visit Reminder Modal (Task 6.2f) */}
      <DoctorVisitModal
        isOpen={isVisitModalOpen}
        onClose={() => setIsVisitModalOpen(false)}
        initialData={editingVisit}
        prefilledReason={prefilledReason}
        onSaved={(saved) => {
          setUpcomingVisit(saved);
        }}
      />

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav />
    </div>
  );
}
