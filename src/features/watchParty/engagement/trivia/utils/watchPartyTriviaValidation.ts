/**
 * Watch Party Trivia Validation & Lifecycle Helpers (Day 6)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WATCH_PARTY_TRIVIA_LIMITS,
  WATCH_PARTY_TRIVIA_QUESTION_TRANSITIONS,
  WATCH_PARTY_TRIVIA_SESSION_TRANSITIONS,
} from '../constants/watchPartyTrivia.constants';
import {
  WatchPartyTriviaCreateInput,
  WatchPartyTriviaQuestion,
  WatchPartyTriviaQuestionStatus,
  WatchPartyTriviaSessionStatus,
} from '../types/watchPartyTrivia.types';

export const canTransitionTriviaSessionStatus = (
  from: WatchPartyTriviaSessionStatus,
  to: WatchPartyTriviaSessionStatus,
): boolean => WATCH_PARTY_TRIVIA_SESSION_TRANSITIONS[from]?.includes(to) ?? false;

export const canTransitionTriviaQuestionStatus = (
  from: WatchPartyTriviaQuestionStatus,
  to: WatchPartyTriviaQuestionStatus,
): boolean => WATCH_PARTY_TRIVIA_QUESTION_TRANSITIONS[from]?.includes(to) ?? false;

export const validateTriviaCreateInput = (
  input: WatchPartyTriviaCreateInput,
  maxQuestions: number = WATCH_PARTY_TRIVIA_LIMITS.maxQuestionsPerSession,
): string | null => {
  if (!input.category) {
    return 'Trivia category is required.';
  }
  if (
    !Number.isInteger(input.questionCount) ||
    input.questionCount < WATCH_PARTY_TRIVIA_LIMITS.minQuestionsPerSession ||
    input.questionCount > maxQuestions
  ) {
    return `Question count must be between ${WATCH_PARTY_TRIVIA_LIMITS.minQuestionsPerSession} and ${maxQuestions}.`;
  }
  if (input.questionDurationSeconds !== undefined) {
    if (
      !Number.isFinite(input.questionDurationSeconds) ||
      input.questionDurationSeconds < WATCH_PARTY_TRIVIA_LIMITS.minQuestionDurationSeconds ||
      input.questionDurationSeconds > WATCH_PARTY_TRIVIA_LIMITS.maxQuestionDurationSeconds
    ) {
      return `Question duration must be between ${WATCH_PARTY_TRIVIA_LIMITS.minQuestionDurationSeconds} and ${WATCH_PARTY_TRIVIA_LIMITS.maxQuestionDurationSeconds} seconds.`;
    }
  }
  return null;
};

export const validateTriviaQuestion = (q: WatchPartyTriviaQuestion): string | null => {
  if (!q.questionId || !q.questionText.trim()) {
    return 'Question text is required.';
  }
  if (
    !Array.isArray(q.options) ||
    q.options.length < WATCH_PARTY_TRIVIA_LIMITS.minOptionsPerQuestion ||
    q.options.length > WATCH_PARTY_TRIVIA_LIMITS.maxOptionsPerQuestion
  ) {
    return 'Question must have between 2 and 4 options.';
  }
  const ids = new Set(q.options.map(o => o.optionId));
  if (ids.size !== q.options.length) {
    return 'Question options must have unique IDs.';
  }
  if (!ids.has(q.correctOptionId)) {
    return 'Correct option ID must reference an existing option.';
  }
  if (q.points <= 0) {
    return 'Question points must be positive.';
  }
  return null;
};

export const isQuestionDeadlinePassed = (
  question: Pick<WatchPartyTriviaQuestion, 'deadlineAt'>,
  nowMs: number = Date.now(),
): boolean => {
  if (!question.deadlineAt) {
    return false;
  }
  const deadlineMs = Date.parse(question.deadlineAt);
  return Number.isFinite(deadlineMs) && nowMs > deadlineMs;
};
