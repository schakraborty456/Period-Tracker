import React from 'react';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Assistant from './Assistant';

beforeAll(() => {
  if (typeof window !== 'undefined' && window.HTMLElement) {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  }
});
import {
  AI_LIMIT_REACHED_MESSAGE,
  AI_USAGE_ERROR_MESSAGE,
} from '../services/firestore';
import { MAX_QUESTION_CHARS } from '../services/ai';

// Mock firebase to avoid App Check or auth side effects
vi.mock('../firebase', () => ({
  auth: {},
  db: {},
  ai: {},
  appCheck: null,
  default: {},
}));

// Mock useAuth
const mockCurrentUser = {
  uid: 'user-chat-123',
  email: 'chat@example.com',
};

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    currentUser: mockCurrentUser,
    loading: false,
  }),
}));

// Mock firestore service
let mockProfile = {
  name: 'Samira',
  avgCycleLength: 28,
  avgPeriodLength: 5,
  dietPreference: 'veg',
  aiConsent: true,
};

let mockPeriods = [
  { id: 'p1', startDate: '2026-11-01', endDate: '2026-11-05', cycleLength: 28 },
];

let mockDailyLogs = [
  { date: '2026-11-20', symptoms: ['cramps'], painScore: 3 },
];

let mockUsageToday = { count: 5, limit: 50, remaining: 45 };
let mockReserveResult = { allowed: true, used: 6, remaining: 44 };

const mockGetAiUsageToday = vi.fn(async () => mockUsageToday);
const mockReserveAiQuestion = vi.fn(async () => mockReserveResult);
const mockUpdateAiConsent = vi.fn(async () => true);

vi.mock('../services/firestore', () => ({
  getUserProfile: vi.fn(async () => mockProfile),
  getUserPeriods: vi.fn(async () => mockPeriods),
  getUserDailyLogs: vi.fn(async () => mockDailyLogs),
  getAiUsageToday: (...args) => mockGetAiUsageToday(...args),
  reserveAiQuestion: (...args) => mockReserveAiQuestion(...args),
  updateAiConsent: (...args) => mockUpdateAiConsent(...args),
  AI_DAILY_LIMIT: 50,
  AI_LIMIT_REACHED_MESSAGE:
    "You have reached today's question limit. Please come back tomorrow.",
  AI_USAGE_ERROR_MESSAGE:
    'Unable to verify your daily question limit. Please check your connection and try again.',
  getRemainingQuestionsMessage: (rem) =>
    rem <= 0
      ? "You have reached today's question limit. Please come back tomorrow."
      : `${rem} questions remaining today.`,
}));

// Mock AI service
const mockAskAssistant = vi.fn(async () => 'This is a helpful, friendly period answer.');

vi.mock('../services/ai', () => ({
  askAssistant: (...args) => mockAskAssistant(...args),
  askAssistantWithMeta: async (...args) => {
    const res = await mockAskAssistant(...args);
    if (res && typeof res === 'object' && 'text' in res) {
      return { text: res.text, truncated: Boolean(res.truncated) };
    }
    return { text: res, truncated: false };
  },
  MAX_QUESTION_CHARS: 600,
  MAX_HISTORY_TURNS: 6,
  AI_MODEL_NAME: 'gemini-3.5-flash-lite',
  normalizeAIError: (err) => err,
  sanitizeContext: (c) => c,
}));

describe('Assistant Page Flow Tests (Task 6.5a)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProfile = {
      name: 'Samira',
      avgCycleLength: 28,
      avgPeriodLength: 5,
      dietPreference: 'veg',
      aiConsent: true,
    };
    mockPeriods = [
      { id: 'p1', startDate: '2026-11-01', endDate: '2026-11-05', cycleLength: 28 },
    ];
    mockDailyLogs = [{ date: '2026-11-20', symptoms: ['cramps'], painScore: 3 }];
    mockUsageToday = { count: 5, limit: 50, remaining: 45 };
    mockReserveResult = { allowed: true, used: 6, remaining: 44 };
    mockAskAssistant.mockResolvedValue('This is a helpful, friendly period answer.');
  });

  // Flow 1: Red-flag stop
  it('1. Red-flag stop: intercepts critical symptom, shows caution highlight and link to condition, and stops without reserving or calling AI', async () => {
    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    // Type a red-flag query (heavy bleeding)
    fireEvent.change(input, { target: { value: 'I have been soaking a pad every hour' } });
    fireEvent.click(sendButton);

    // Should show user message and red-flag assistant bubble
    await waitFor(() => {
      expect(screen.getByText('I have been soaking a pad every hour')).toBeTruthy();
      expect(screen.getByText(/Medical Care Recommended/i)).toBeTruthy();
      expect(screen.getByText(/Conditions Library/i)).toBeTruthy();
    });

    // Link should point to /conditions/heavy-periods
    const libraryLink = screen.getByText(/Conditions Library/i);
    expect(libraryLink.getAttribute('href')).toBe('/conditions/heavy-periods');

    // Crucial check: neither reservation nor askAssistant was called!
    expect(mockReserveAiQuestion).not.toHaveBeenCalled();
    expect(mockAskAssistant).not.toHaveBeenCalled();
  });

  // Flow 2: Consent modal gate
  it('2. Consent modal gate: opens modal if profile.aiConsent is false; stops on decline, saves consent and proceeds on accept', async () => {
    mockProfile.aiConsent = false;

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'What foods help with fatigue in luteal phase?' } });
    fireEvent.click(sendButton);

    // Modal should open with mandatory disclosure
    await waitFor(() => {
      expect(screen.getByText(/Mandatory Service Disclosure/i)).toBeTruthy();
      expect(
        screen.getByText(/Your question and cycle context are processed by Google and may be reviewed./i)
      ).toBeTruthy();
    });

    // Has NOT called reserve or askAssistant yet
    expect(mockReserveAiQuestion).not.toHaveBeenCalled();
    expect(mockAskAssistant).not.toHaveBeenCalled();

    // Test decline: click "Not Now"
    const declineButton = screen.getByRole('button', { name: /not now/i });
    fireEvent.click(declineButton);

    // Modal closes and no call is made
    await waitFor(() => {
      expect(screen.queryByText(/Mandatory Service Disclosure/i)).toBeNull();
    });
    expect(mockReserveAiQuestion).not.toHaveBeenCalled();
    expect(mockAskAssistant).not.toHaveBeenCalled();

    // Now re-trigger and accept
    fireEvent.change(input, { target: { value: 'What foods help with fatigue in luteal phase?' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /i agree & continue/i })).toBeTruthy();
    });

    const acceptButton = screen.getByRole('button', { name: /i agree & continue/i });
    fireEvent.click(acceptButton);

    // On accept, updates Firestore profile consent and executes send
    await waitFor(() => {
      expect(mockUpdateAiConsent).toHaveBeenCalledWith('user-chat-123', true);
      expect(mockReserveAiQuestion).toHaveBeenCalled();
      expect(mockAskAssistant).toHaveBeenCalled();
      expect(screen.getByText('This is a helpful, friendly period answer.')).toBeTruthy();
    });
  });

  // Flow 3: Limit reached stop
  it('3. Limit reached stop: shows AI_LIMIT_REACHED_MESSAGE and stops without calling AI model', async () => {
    mockReserveResult = { allowed: false, used: 50, remaining: 0 };

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'Can you give me gentle cramps relief tips?' } });
    fireEvent.click(sendButton);

    // reserveAiQuestion was called
    await waitFor(() => {
      expect(mockReserveAiQuestion).toHaveBeenCalled();
    });

    // Shows limit reached message in assistant bubble and header banner
    await waitFor(() => {
      const elements = screen.getAllByText(AI_LIMIT_REACHED_MESSAGE);
      expect(elements.length).toBeGreaterThanOrEqual(1);
    });

    // Does NOT call askAssistant!
    expect(mockAskAssistant).not.toHaveBeenCalled();
  });

  // Flow 4: Normal question reservation before AI call
  it('4. Normal question: reserves slot in Firestore BEFORE calling askAssistant and displays response', async () => {
    const callOrder = [];
    mockReserveAiQuestion.mockImplementation(async () => {
      callOrder.push('reserve');
      return { allowed: true, used: 1, remaining: 49 };
    });
    mockAskAssistant.mockImplementation(async () => {
      callOrder.push('ai');
      return 'Warm water, chamomile tea, and resting may help ease discomfort.';
    });

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'How can I relax cramps naturally?' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(
        screen.getByText('Warm water, chamomile tea, and resting may help ease discomfort.')
      ).toBeTruthy();
    });

    // Verify exact ordering: reserve happened before AI!
    expect(callOrder).toEqual(['reserve', 'ai']);
    // Verify standard disclaimer attached
    expect(
      screen.getByText(
        /If you experience severe pain, heavy bleeding, or concerning symptoms/i
      )
    ).toBeTruthy();
  });

  // Flow 5: History turn capping
  it('5. History turn capping: passes prior conversation history capped at MAX_HISTORY_TURNS (6)', async () => {
    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    // Turn 1
    fireEvent.change(input, { target: { value: 'Question 1' } });
    fireEvent.click(sendButton);
    await waitFor(() => expect(screen.getByText('Question 1')).toBeTruthy());

    // In turn 1, prior history was empty
    expect(mockAskAssistant).toHaveBeenLastCalledWith(
      expect.objectContaining({
        question: 'Question 1',
        history: [],
      })
    );

    // Turn 2
    fireEvent.change(input, { target: { value: 'Question 2' } });
    fireEvent.click(sendButton);
    await waitFor(() => expect(screen.getByText('Question 2')).toBeTruthy());

    // In turn 2, prior history should contain user Q1 and assistant A1 (2 items)
    expect(mockAskAssistant).toHaveBeenLastCalledWith(
      expect.objectContaining({
        question: 'Question 2',
        history: expect.arrayContaining([
          expect.objectContaining({ role: 'user', text: 'Question 1' }),
          expect.objectContaining({ role: 'assistant' }),
        ]),
      })
    );

    const lastCall = mockAskAssistant.mock.calls[mockAskAssistant.mock.calls.length - 1][0];
    expect(lastCall.history.length).toBeLessThanOrEqual(6);
  });

  // Flow 6: Friendly error message handling & Retry
  it('6. Error handling: maps error codes to calm friendly messages and provides working retry', async () => {
    // 1. Simulate rate-limit error
    const rateLimitError = new Error('Rate limit reached');
    rateLimitError.code = 'rate-limit';
    mockAskAssistant.mockRejectedValueOnce(rateLimitError);

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'Why am I craving salt?' } });
    fireEvent.click(sendButton);

    // Displays calm friendly rate-limit message
    await waitFor(() => {
      expect(screen.getByText(/We're receiving a lot of questions right now!/i)).toBeTruthy();
    });

    // Shows Retry button
    const retryButton = screen.getByRole('button', { name: /retry/i });
    expect(retryButton).toBeTruthy();

    // Now make the retry succeed
    mockAskAssistant.mockResolvedValueOnce('Salt cravings may happen as progesterone shifts.');
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByText('Salt cravings may happen as progesterone shifts.')).toBeTruthy();
    });
  });

  // Flow 7: Double submit prevention
  it('7. Double submit prevention: disables send button and displays thinking animation while request is pending', async () => {
    let resolveAi;
    const slowPromise = new Promise((resolve) => {
      resolveAi = resolve;
    });
    mockAskAssistant.mockReturnValueOnce(slowPromise);

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'What causes mood swings?' } });
    fireEvent.click(sendButton);

    // While in flight:
    await waitFor(() => {
      expect(screen.getByText(/Thinking\.\.\./i)).toBeTruthy();
      expect(sendButton.disabled).toBe(true);
    });

    // Second click should not trigger another AI call
    fireEvent.click(sendButton);
    expect(mockAskAssistant).toHaveBeenCalledTimes(1);

    // Finish request
    resolveAi('Hormonal shifts between estrogen and progesterone can affect mood.');
    await waitFor(() => {
      expect(
        screen.getByText('Hormonal shifts between estrogen and progesterone can affect mood.')
      ).toBeTruthy();
      expect(screen.queryByText(/Thinking\.\.\./i)).toBeNull();
    });
  });

  // Flow 8: "New chat" clears messages
  it('8. "New chat": clears all conversation messages, input, and errors from memory', async () => {
    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    // Send a message
    fireEvent.change(input, { target: { value: 'How does sleep affect cramps?' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText('How does sleep affect cramps?')).toBeTruthy();
      expect(screen.getByText('This is a helpful, friendly period answer.')).toBeTruthy();
    });

    // Click "New chat" button
    const newChatButton = screen.getByRole('button', { name: /new chat/i });
    fireEvent.click(newChatButton);

    // Message list should be cleared back to welcome card
    await waitFor(() => {
      expect(screen.queryByText('How does sleep affect cramps?')).toBeNull();
      expect(screen.getByText(/How can I support you today\?/i)).toBeTruthy();
    });
  });

  // Flow 9: Suggested questions chips (Task 6.5b)
  it('9. Suggested questions: renders phase-tailored chips on welcome card and tapping one submits the question', async () => {
    mockAskAssistant.mockResolvedValueOnce('Gentle movements and warmth may ease period cramps.');

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    // Should display suggested questions section
    await waitFor(() => {
      expect(screen.getByText(/Suggested for your/i)).toBeTruthy();
    });

    // Find a suggested question chip (matching user's luteal phase)
    const chip = screen.getByRole('button', {
      name: /Healthy ways to manage premenstrual sugar cravings\?/i,
    });
    expect(chip).toBeTruthy();

    // Click the suggested chip
    fireEvent.click(chip);

    // Should trigger reservation, call askAssistant, and display answer
    await waitFor(() => {
      expect(mockReserveAiQuestion).toHaveBeenCalled();
      expect(mockAskAssistant).toHaveBeenCalledWith(
        expect.objectContaining({
          question: 'Healthy ways to manage premenstrual sugar cravings?',
        })
      );
      expect(
        screen.getByText('Gentle movements and warmth may ease period cramps.')
      ).toBeTruthy();
    });
  });

  // Flow 10: Rich Markdown link rendering in AI answers (Task 6.5b)
  it('10. Markdown links: renders internal [Condition](/conditions/:id) as clickable React Router Link', async () => {
    mockAskAssistant.mockResolvedValueOnce(
      'To understand your symptoms better, read our guide on [Period Cramps (Dysmenorrhea)](/conditions/dysmenorrhea). Remember to **drink warm water**.'
    );

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'Tell me about cramps' } });
    fireEvent.click(sendButton);

    // Verify condition link is rendered as a clickable link pointing to /conditions/dysmenorrhea
    await waitFor(() => {
      const conditionLink = screen.getByRole('link', {
        name: /Period Cramps \(Dysmenorrhea\)/i,
      });
      expect(conditionLink).toBeTruthy();
      expect(conditionLink.getAttribute('href')).toBe('/conditions/dysmenorrhea');

      // Verify bold text
      const boldText = screen.getByText('drink warm water');
      expect(boldText.tagName.toLowerCase()).toBe('strong');

      // Verify persistent disclaimer banner under response
      expect(
        screen.getByText(
          /General information, not medical advice\. If you experience severe pain/i
        )
      ).toBeTruthy();
    });
  });

  // Flow 11: Suggestions bar when conversation has messages (Task 6.5b)
  it('11. Suggestions bar: renders quick suggestion chips above input when chat has messages', async () => {
    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'Why do cycles change?' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText('Why do cycles change?')).toBeTruthy();
      // Suggestions bar should appear
      expect(screen.getByText(/💡 Suggestions:/i)).toBeTruthy();
    });
  });

  // Flow 12: Truncation notice when finishReason hits MAX_TOKENS (Phase C)
  it('12. Truncation notice: shows calm continuation prompt when answer is truncated', async () => {
    mockAskAssistant.mockResolvedValueOnce({
      text: 'Here are the first few nutrition ideas...',
      truncated: true,
    });

    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about your cycle/i)).toBeTruthy();
    });

    const input = screen.getByPlaceholderText(/Ask about your cycle/i);
    const sendButton = screen.getByRole('button', { name: /send question/i });

    fireEvent.change(input, { target: { value: 'Share meal ideas for luteal phase' } });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText('Here are the first few nutrition ideas...')).toBeTruthy();
      expect(
        screen.getByText('This answer was cut short. Ask me to continue.')
      ).toBeTruthy();
    });
  });
});
