import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import {
  getUserProfile,
  getUserPeriods,
  getUserDailyLogs,
} from '../services/firestore';
import {
  getCycleLengthsFromPeriods,
  detectIrregularCycle,
} from '../utils/cycleCalculator';
import CycleCalendar from '../components/CycleCalendar';
import CycleLengthChart from '../components/CycleLengthChart';
import IrregularCycleAlert from '../components/IrregularCycleAlert';
import Button from '../components/Button';
import Card from '../components/Card';
import BottomNav from '../components/BottomNav';
import DisclaimerBanner from '../components/DisclaimerBanner';

export default function History() {
  const { currentUser } = useAuth();
  const { t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [profile, setProfile] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [dailyLogs, setDailyLogs] = useState([]);

  async function loadHistory() {
    if (!currentUser) return;
    try {
      setLoading(true);
      setError(null);

      const [userProf, userPeriods, userLogs] = await Promise.all([
        getUserProfile(currentUser.uid),
        getUserPeriods(currentUser.uid),
        getUserDailyLogs(currentUser.uid, 180),
      ]);

      setProfile(userProf);
      setPeriods(userPeriods || []);
      setDailyLogs(userLogs || []);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Error loading cycle history:', err?.code || 'unknown');
      }
      setError('Could not load your cycle history. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, [currentUser]);

  const cycleLengths = getCycleLengthsFromPeriods(periods);
  const irregularStatus = detectIrregularCycle(cycleLengths);

  return (
    <div className="min-h-screen bg-background text-textMain px-4 pt-6 pb-28 md:pb-12">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2 pb-3 border-b border-pink-100">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-pink-100 flex items-center justify-center text-textMuted hover:text-textMain hover:border-primary/40 transition-colors shadow-xs"
              aria-label="Back to Dashboard"
            >
              ←
            </Link>
            <div>
              <h1 className="text-lg font-bold font-heading text-textMain leading-tight">
                {t('history.title')}
              </h1>
              <p className="text-xs text-textMuted">
                {t('history.subtitle')}
              </p>
            </div>
          </div>

          <Link to="/log">
            <Button variant="secondary" className="text-xs px-3 py-1.5 min-h-[44px]">
              + Log Day
            </Button>
          </Link>
        </header>

        {/* Loading State */}
        {loading ? (
          <Card className="text-center p-8 space-y-2">
            <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-textMuted">Loading cycle calendar and history...</p>
          </Card>
        ) : error ? (
          <Card className="text-center py-8 space-y-3">
            <div className="text-3xl">⚠️</div>
            <h2 className="text-base font-bold font-heading text-textMain">
              Unable to Load History
            </h2>
            <p className="text-xs text-textMuted">{error}</p>
            <Button variant="secondary" onClick={loadHistory} className="text-xs min-h-[44px]">
              Try Again
            </Button>
          </Card>
        ) : (
          <>
            {/* Onboarding CTA if profile missing */}
            {!profile && (
              <Card className="p-4 bg-primary-soft/40 border border-pink-200 flex items-center justify-between gap-3 flex-wrap">
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-textMain">Personalize cycle phase overlays</p>
                  <p className="text-textMuted text-[11px]">
                    Complete onboarding to view phase colors and predictions on your calendar.
                  </p>
                </div>
                <Link to="/onboarding">
                  <Button variant="primary" className="text-xs min-h-[44px]">
                    Start Setup →
                  </Button>
                </Link>
              </Card>
            )}

            {/* Irregular Cycle Alert (if detected across recorded periods) */}
            {irregularStatus.isIrregular && (
              <IrregularCycleAlert
                irregularStatus={irregularStatus}
                variant="insights"
              />
            )}

            {/* 1. Interactive Monthly Calendar with Phase Dots & Day Inspector */}
            <CycleCalendar
              periods={periods}
              dailyLogs={dailyLogs}
              avgCycleLength={profile?.avgCycleLength || 28}
              avgPeriodLength={profile?.avgPeriodLength || 5}
            />

            {/* 2. Cycle Length Graph */}
            <CycleLengthChart periods={periods} />

            {/* Quick Links to Insights & Doctor Report */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link to="/insights" className="block">
                <Button variant="secondary" fullWidth className="text-xs min-h-[44px]">
                  🔍 View Risk Insights →
                </Button>
              </Link>
              <Link to="/report" className="block">
                <Button variant="secondary" fullWidth className="text-xs min-h-[44px]">
                  📋 Export Doctor Report →
                </Button>
              </Link>
            </div>
          </>
        )}

        {/* Medical Disclaimer */}
        <DisclaimerBanner variant="footer" className="mt-4" />
      </div>

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
