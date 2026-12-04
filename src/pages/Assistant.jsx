import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import {
  getUserProfile,
  getUserPeriods,
  getUserDailyLogs,
  getAiUsageToday,
  reserveAiQuestion,
  updateAiConsent,
  AI_DAILY_LIMIT,
  AI_LIMIT_REACHED_MESSAGE,
  AI_USAGE_ERROR_MESSAGE,
  getRemainingQuestionsMessage,
} from '../services/firestore';
import {
  calculateCycleSummary,
  getCycleLengthsFromPeriods,
} from '../utils/cycleCalculator';
import { evaluateRiskFlags } from '../utils/riskScreening';
import { formatLocalDate } from '../utils/dateHelpers';
import { checkAiRedFlags } from '../utils/aiRedFlagCheck';
import { buildAiCycleContext } from '../utils/aiContextBuilder';
import {
  askAssistantWithMeta,
  MAX_QUESTION_CHARS,
  MAX_HISTORY_TURNS,
} from '../services/ai';
import AiConsentModal from '../components/AiConsentModal';
import AiMessageRenderer from '../components/AiMessageRenderer';
import { getSuggestedQuestions } from '../data/suggestedQuestions';
import Button from '../components/Button';
import Card from '../components/Card';

const FRIENDLY_ERROR_MESSAGES = {
  'rate-limit':
    "We're receiving a lot of questions right now! You've reached the free-tier question limit. Please take a gentle pause and try asking again in a few minutes.",
  'app-check':
    'Security verification could not be completed. Please refresh the page and try again.',
  network:
    'Unable to connect to the assistant. Please check your internet connection and try again.',
  'invalid-input': `Please check your question and keep it under ${MAX_QUESTION_CHARS} characters.`,
  'usage-error':
    'Unable to verify your daily question limit. Please check your connection and try again.',
  unknown:
    'Something went wrong while generating an answer. Please try again in a moment.',
};

export default function Assistant() {
  const { currentUser } = useAuth();
  const { t } = useLanguage();

  // Chat messages stored ONLY in React state (zero persistence)
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');

  // User health context data
  const [profile, setProfile] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [dailyLogs, setDailyLogs] = useState([]);

  // Usage & limits
  const [remainingQuestions, setRemainingQuestions] = useState(AI_DAILY_LIMIT);

  // UI state
  const [loadingData, setLoadingData] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [lastError, setLastError] = useState(null);

  // Consent modal state
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [isSavingConsent, setIsSavingConsent] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState('');

  const messagesEndRef = useRef(null);

  // Auto-scroll to latest message
  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, lastError]);

  // Load user profile, periods, daily logs, and today's usage count
  useEffect(() => {
    async function loadAssistantData() {
      if (!currentUser) return;
      try {
        setLoadingData(true);
        const [prof, userPeriods, userLogs, usageToday] = await Promise.all([
          getUserProfile(currentUser.uid),
          getUserPeriods(currentUser.uid),
          getUserDailyLogs(currentUser.uid, 60),
          getAiUsageToday(currentUser.uid).catch(() => ({
            remaining: AI_DAILY_LIMIT,
          })),
        ]);

        setProfile(prof || null);
        setPeriods(userPeriods || []);
        setDailyLogs(userLogs || []);
        if (usageToday && typeof usageToday.remaining === 'number') {
          setRemainingQuestions(usageToday.remaining);
        }
      } catch (err) {
        // Fallback gracefully without technical crash
        setRemainingQuestions(AI_DAILY_LIMIT);
      } finally {
        setLoadingData(false);
      }
    }

    loadAssistantData();
  }, [currentUser]);

  // Derive user's current cycle phase for tailored suggested questions & context
  const cycleLengths = getCycleLengthsFromPeriods(periods);
  const cycleInfo =
    periods[0]?.startDate && profile
      ? calculateCycleSummary(
          periods[0].startDate,
          {
            cycleLength: profile.avgCycleLength,
            cycleHistory:
              cycleLengths.length > 0 ? cycleLengths : [profile.avgCycleLength],
          },
          profile.avgPeriodLength
        )
      : null;

  const currentPhase = cycleInfo?.currentPhase || profile?.currentPhase || null;
  const suggestedQuestions = getSuggestedQuestions(currentPhase);

  // Build cycle context using existing calculations (mirrors Dashboard and Insights)
  function buildCurrentContext() {
    const screening = evaluateRiskFlags({
      periods,
      dailyLogs,
      today: formatLocalDate(new Date()),
    });
    const activeRiskFlags = (screening?.flags || []).map((f) => f.id);

    return buildAiCycleContext({
      profile,
      cycleInfo,
      dailyLogs,
      activeRiskFlags,
      referenceDate: new Date(),
    });
  }

  // Core execution flow for questions that pass red-flag and consent gates (Steps 4-7)
  async function executeSend(questionText) {
    if (!currentUser || !questionText) return;

    setLastError(null);
    setIsSending(true);

    // Add user message to in-memory state
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: questionText,
      timestamp: Date.now(),
    };

    // Prior history turns capped at MAX_HISTORY_TURNS
    const priorHistory = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-MAX_HISTORY_TURNS);

    setMessages((prev) => [...prev, userMsg]);

    try {
      // Step (4): Reserve question in Firestore daily limiter
      const todayDate = formatLocalDate(new Date());
      let reserveResult;
      try {
        reserveResult = await reserveAiQuestion(currentUser.uid, todayDate);
      } catch (err) {
        const usageCode = err?.code || 'usage-error';
        const usageMsg =
          err?.message || FRIENDLY_ERROR_MESSAGES['usage-error'] || AI_USAGE_ERROR_MESSAGE;
        setLastError({
          code: usageCode,
          message: usageMsg,
          canRetry: true,
          failedQuestion: questionText,
        });
        setIsSending(false);
        return;
      }

      if (!reserveResult || !reserveResult.allowed) {
        setRemainingQuestions(0);
        setMessages((prev) => [
          ...prev,
          {
            id: `asst-${Date.now()}-limit`,
            role: 'assistant',
            text: AI_LIMIT_REACHED_MESSAGE,
            timestamp: Date.now(),
          },
        ]);
        setIsSending(false);
        return;
      }

      setRemainingQuestions(reserveResult.remaining);

      // Step (5): Build cycle context
      const context = buildCurrentContext();

      // Step (6): Call askAssistantWithMeta
      const { text: answer, truncated } = await askAssistantWithMeta({
        question: questionText,
        context,
        history: priorHistory,
      });

      // Step (7): Show answer
      const asstMsg = {
        id: `asst-${Date.now()}`,
        role: 'assistant',
        text: answer,
        truncated: Boolean(truncated),
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, asstMsg]);
    } catch (err) {
      const errCode = err?.code || 'unknown';
      const friendlyMessage =
        FRIENDLY_ERROR_MESSAGES[errCode] ||
        err?.message ||
        FRIENDLY_ERROR_MESSAGES.unknown;

      setLastError({
        code: errCode,
        message: friendlyMessage,
        canRetry: errCode !== 'invalid-input',
        failedQuestion: questionText,
      });
    } finally {
      setIsSending(false);
    }
  }

  // Handle form submission with exact 7-step sequence (supports direct question override from chips)
  async function handleSubmit(e, overrideText = null) {
    if (e) e.preventDefault();
    if (!currentUser || isSending) return;

    const raw = typeof overrideText === 'string' ? overrideText : input;
    // Step (1): Trim question and enforce MAX_QUESTION_CHARS
    const trimmed = (raw || '').trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_QUESTION_CHARS) {
      setLastError({
        code: 'invalid-input',
        message: FRIENDLY_ERROR_MESSAGES['invalid-input'],
        canRetry: false,
      });
      return;
    }

    // Step (2): Pre-call red-flag detection
    const redFlag = checkAiRedFlags(trimmed);
    if (redFlag && redFlag.isRedFlag) {
      setInput('');
      setLastError(null);
      // Show user question bubble and assistant red-flag response, then STOP
      const userBubble = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: Date.now(),
      };
      const redFlagBubble = {
        id: `asst-rf-${Date.now()}`,
        role: 'assistant',
        text: redFlag.message,
        isRedFlag: true,
        conditionId: redFlag.conditionId || null,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userBubble, redFlagBubble]);
      return; // STOP: no consent modal, no usage count, no AI call
    }

    // Step (3): Consent gate
    if (profile?.aiConsent !== true) {
      setPendingQuestion(trimmed);
      setIsConsentModalOpen(true);
      return; // Wait for user action on consent modal
    }

    // Steps (4)-(7): Continue with send
    setInput('');
    await executeSend(trimmed);
  }

  // Quick-tap handler for suggested question chips
  function handleSelectSuggestedQuestion(questionText) {
    if (isSending || !questionText) return;
    setInput(questionText);
    handleSubmit(null, questionText);
  }

  // Consent modal handlers
  async function handleAcceptConsent() {
    if (!currentUser) return;
    try {
      setIsSavingConsent(true);
      await updateAiConsent(currentUser.uid, true);
      setProfile((prev) => ({ ...(prev || {}), aiConsent: true }));
      setIsConsentModalOpen(false);
      const questionToSend = pendingQuestion;
      setPendingQuestion('');
      setInput('');
      if (questionToSend) {
        await executeSend(questionToSend);
      }
    } catch (err) {
      setLastError({
        code: 'unknown',
        message:
          'Could not save your consent preference. Please check your connection and try again.',
        canRetry: false,
      });
    } finally {
      setIsSavingConsent(false);
    }
  }

  function handleDeclineConsent() {
    setIsConsentModalOpen(false);
    setPendingQuestion('');
  }

  // "New chat" button clears chat state completely
  function handleNewChat() {
    setMessages([]);
    setInput('');
    setLastError(null);
    setPendingQuestion('');
  }

  // Retry sending after transient failure
  function handleRetry() {
    if (lastError?.failedQuestion) {
      const q = lastError.failedQuestion;
      setLastError(null);
      executeSend(q);
    }
  }

  const canSubmit =
    input.trim().length > 0 &&
    input.length <= MAX_QUESTION_CHARS &&
    !isSending &&
    !loadingData;

  return (
    <div className="min-h-screen bg-background text-textMain flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-xs border-b border-pink-100">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl bg-white border border-pink-100 flex items-center justify-center text-textMuted hover:text-textMain hover:border-primary/40 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Back to Dashboard"
            >
              ←
            </Link>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-bold font-heading text-textMain">
                  {t('assistant.title')}
                </h1>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-100 text-primary font-semibold">
                  Preview
                </span>
              </div>
              <p className="text-[11px] text-textMuted">{t('common.appSubtitle')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-textMuted hover:text-textMain bg-white border border-pink-100 hover:border-primary/40 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('assistant.newChat')}
          </button>
        </div>

        {/* Persistent Short Disclaimer & Daily Usage Count */}
        <div className="bg-pink-50/70 border-t border-pink-100/60 px-4 py-2">
          <div className="max-w-2xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]">
            <div className="flex items-center gap-1.5 text-textMuted">
              <span aria-hidden="true">ℹ️</span>
              <span className="font-medium text-textMain">
                {t('assistant.disclaimer')}
              </span>
            </div>
            <div className="text-textMuted font-medium">
              {getRemainingQuestionsMessage(remainingQuestions)}
            </div>
          </div>
        </div>
      </header>

      {/* Message List */}
      <main
        className="flex-1 overflow-y-auto px-4 py-6 space-y-4 max-w-2xl w-full mx-auto"
        aria-live="polite"
        aria-relevant="additions"
        role="log"
      >
        {messages.length === 0 ? (
          <div className="text-center py-6 space-y-4 max-w-sm mx-auto">
            <div className="w-14 h-14 bg-primary-soft text-primary rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-xs">
              🌸
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold font-heading text-textMain">
                How can I support you today?
              </h2>
              <p className="text-xs text-textMuted leading-relaxed">
                Ask about cycle phases, nutrition tips, comfort care, or how you
                are feeling.
              </p>
            </div>

            {/* Phase-tailored Suggested Questions (Task 6.5b) */}
            <div className="space-y-2 pt-1 text-left">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold font-heading text-textMain flex items-center gap-1.5">
                  <span aria-hidden="true">💡</span>
                  <span>
                    Suggested for your {currentPhase ? `${currentPhase} phase` : 'cycle'}
                  </span>
                </span>
                <span className="text-[10px] text-textMuted">Tap to ask</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleSelectSuggestedQuestion(q.text)}
                    disabled={isSending}
                    className="p-3 text-left rounded-xl bg-surface hover:bg-pink-50/70 border border-pink-100 hover:border-pink-300 text-textMain text-xs font-medium transition-all shadow-2xs hover:shadow-xs flex items-center gap-2.5 min-h-[44px] group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                  >
                    <span
                      className="text-base shrink-0 group-hover:scale-110 transition-transform"
                      aria-hidden="true"
                    >
                      {q.icon}
                    </span>
                    <span className="flex-1 leading-snug">{q.text}</span>
                    <span
                      className="text-primary text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <Card className="text-left p-3.5 space-y-2 border border-pink-100 bg-surface/80">
              <div className="flex items-center gap-1.5 font-bold text-xs text-textMain">
                <span aria-hidden="true">💡</span>
                <span>Privacy &amp; Safety Notice</span>
              </div>
              <p className="text-[11px] text-textMuted leading-relaxed">
                Your question and sanitized cycle context are processed by Google.
                Your name, email, and personal identifiers are strictly excluded.
              </p>
            </Card>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'user' ? (
                <div className="max-w-[85%] rounded-2xl rounded-tr-xs bg-primary text-white px-4 py-2.5 text-xs shadow-xs">
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                </div>
              ) : msg.isRedFlag ? (
                <div className="max-w-[90%] rounded-2xl rounded-tl-xs bg-amber-50/90 border border-amber-200 text-amber-950 p-4 text-xs shadow-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-amber-900 text-xs">
                    <span aria-hidden="true">⚠️</span>
                    <span>Medical Care Recommended</span>
                  </div>
                  <AiMessageRenderer content={msg.text} />
                  {msg.conditionId && (
                    <div className="pt-1.5 border-t border-amber-200/60">
                      <Link
                        to={`/conditions/${msg.conditionId}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline hover:text-primary-dark"
                      >
                        Learn more in our Conditions Library →
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="max-w-[90%] rounded-2xl rounded-tl-xs bg-surface border border-pink-100 text-textMain p-4 text-xs shadow-xs space-y-2.5">
                  <div className="flex items-center gap-1.5 font-bold text-primary text-xs">
                    <span aria-hidden="true">🌸</span>
                    <span>Assistant Guide</span>
                  </div>
                  <AiMessageRenderer content={msg.text} />
                  {msg.truncated && (
                    <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 rounded-lg px-2.5 py-1.5">
                      This answer was cut short. Ask me to continue.
                    </p>
                  )}
                  <div className="pt-2 border-t border-pink-100/80 flex items-start gap-1.5 text-[10px] text-textMuted leading-normal">
                    <span aria-hidden="true" className="shrink-0 mt-0.5">
                      ℹ️
                    </span>
                    <span>
                      General information, not medical advice. If you experience
                      severe pain, heavy bleeding, or concerning symptoms, please
                      consult a healthcare provider.
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))
        )}

        {/* Typing indicator */}
        {isSending && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-tl-xs bg-surface border border-pink-100 px-4 py-3 text-xs text-textMuted flex items-center gap-2 shadow-xs">
              <span
                className="w-2 h-2 rounded-full bg-primary animate-bounce"
                style={{ animationDelay: '0ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-primary animate-bounce"
                style={{ animationDelay: '150ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-primary animate-bounce"
                style={{ animationDelay: '300ms' }}
              />
              <span className="text-[11px] ml-1">Thinking...</span>
            </div>
          </div>
        )}

        {/* Friendly Error Banner */}
        {lastError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-start gap-2">
              <span className="text-sm mt-0.5" aria-hidden="true">
                ⚠️
              </span>
              <p className="leading-relaxed">{lastError.message}</p>
            </div>
            {lastError.canRetry && (
              <button
                type="button"
                onClick={handleRetry}
                className="min-h-[44px] min-w-[44px] px-3.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 font-semibold shrink-0 text-xs transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      {/* Input Bar */}
      <footer className="sticky bottom-0 bg-surface/95 backdrop-blur-xs border-t border-pink-100 p-3 space-y-2">
        {/* Quick Question Chips (horizontal scroll when messages exist) */}
        {messages.length > 0 && (
          <div className="max-w-2xl mx-auto overflow-x-auto no-scrollbar py-0.5 -mx-1 px-1 flex items-center gap-2">
            <span className="text-[11px] text-textMuted shrink-0 font-medium pl-0.5">
              💡 Suggestions:
            </span>
            {suggestedQuestions.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => handleSelectSuggestedQuestion(q.text)}
                disabled={isSending}
                className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-full bg-pink-50/80 hover:bg-pink-100/90 border border-pink-200/60 text-textMain text-[11px] font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span aria-hidden="true">{q.icon}</span>
                <span className="truncate max-w-[220px]">{q.text}</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Ask about your cycle, nutrition, or symptoms..."
                disabled={isSending}
                rows={2}
                className="w-full text-xs p-3 rounded-xl border border-pink-100 bg-background text-textMain focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-primary focus:border-primary resize-none min-h-[44px]"
                aria-label="Ask a question"
              />
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              aria-label="Send question"
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-primary text-white font-semibold text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:bg-primary-dark transition-colors shadow-xs flex items-center justify-center shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isSending ? (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : (
                <span>{t('assistant.send')}</span>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-textMuted px-1">
            <span>Press Enter to send, Shift+Enter for new line</span>
            <span
              className={
                input.length > MAX_QUESTION_CHARS ? 'text-rose-600 font-bold' : ''
              }
            >
              {input.length}/{MAX_QUESTION_CHARS}
            </span>
          </div>
        </form>
      </footer>

      {/* AI Consent Modal Gate */}
      <AiConsentModal
        isOpen={isConsentModalOpen}
        onConsent={handleAcceptConsent}
        onClose={handleDeclineConsent}
        isSubmitting={isSavingConsent}
      />
    </div>
  );
}
