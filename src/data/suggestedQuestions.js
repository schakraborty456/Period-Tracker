/**
 * suggestedQuestions.js - Quick-tap suggested questions for AI Assistant (Task 6.5b).
 *
 * Provides evidence-informed, friendly questions tailored to the user's
 * current cycle phase (menstrual, follicular, ovulation, luteal) or general fallback.
 */

export const PHASE_SUGGESTED_QUESTIONS = {
  menstrual: [
    {
      id: 'm1',
      icon: '🩸',
      text: 'What foods help ease cramps during my period?',
    },
    {
      id: 'm2',
      icon: '😴',
      text: 'Why do I feel extra tired on Day 1 and Day 2?',
    },
    {
      id: 'm3',
      icon: '🍵',
      text: 'Comfort care tips for managing heavy menstrual flow',
    },
    {
      id: 'm4',
      icon: '🧘‍♀️',
      text: 'Gentle home stretches safe during period bleeding',
    },
  ],
  follicular: [
    {
      id: 'f1',
      icon: '🌱',
      text: 'Best nutrition tips as my estrogen and energy rise?',
    },
    {
      id: 'f2',
      icon: '⚡',
      text: 'Why is my energy naturally higher in the follicular phase?',
    },
    {
      id: 'f3',
      icon: '🥗',
      text: 'What foods help my body prepare for ovulation?',
    },
    {
      id: 'f4',
      icon: '🏃‍♀️',
      text: 'Light movement and workout ideas for follicular days',
    },
  ],
  ovulation: [
    {
      id: 'o1',
      icon: '✨',
      text: 'Why do I feel mild lower pelvic twinges mid-cycle?',
    },
    {
      id: 'o2',
      icon: '🥑',
      text: 'Nutrient-rich foods to support the ovulation phase',
    },
    {
      id: 'o3',
      icon: '💧',
      text: 'How much water and electrolytes should I have around ovulation?',
    },
    {
      id: 'o4',
      icon: '🌟',
      text: 'What self-care habits help maintain peak ovulation energy?',
    },
  ],
  luteal: [
    {
      id: 'l1',
      icon: '🍫',
      text: 'Healthy ways to manage premenstrual sugar cravings?',
    },
    {
      id: 'l2',
      icon: '🎈',
      text: 'Why do I feel bloated and moody before my period?',
    },
    {
      id: 'l3',
      icon: '🌙',
      text: 'Evening self-care habits for better luteal sleep',
    },
    {
      id: 'l4',
      icon: '🥜',
      text: 'Magnesium-rich foods to support the luteal phase',
    },
  ],
  general: [
    {
      id: 'g1',
      icon: '🥗',
      text: 'What foods support a healthy natural cycle?',
    },
    {
      id: 'g2',
      icon: '🌸',
      text: 'Home comfort care tips for period cramp relief',
    },
    {
      id: 'g3',
      icon: '📅',
      text: 'Why does my cycle length vary by a few days?',
    },
    {
      id: 'g4',
      icon: '🧘‍♀️',
      text: 'How do sleep and stress affect my menstrual cycle?',
    },
  ],
};

/**
 * Returns suggested questions tailored to the specified cycle phase.
 * Falls back to general questions if the phase is missing, unknown, or invalid.
 *
 * @param {string|null} phase - 'menstrual' | 'follicular' | 'ovulation' | 'luteal'
 * @returns {Array<{ id: string, icon: string, text: string }>}
 */
export function getSuggestedQuestions(phase) {
  if (!phase || typeof phase !== 'string') {
    return PHASE_SUGGESTED_QUESTIONS.general;
  }
  const normalized = phase.trim().toLowerCase();
  return (
    PHASE_SUGGESTED_QUESTIONS[normalized] || PHASE_SUGGESTED_QUESTIONS.general
  );
}
