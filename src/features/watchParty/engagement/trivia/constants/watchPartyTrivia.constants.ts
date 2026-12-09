/**
 * Watch Party Trivia Constants (Day 6)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyTriviaCategory,
  WatchPartyTriviaQuestionStatus,
  WatchPartyTriviaScoringConfig,
  WatchPartyTriviaSessionStatus,
} from '../types/watchPartyTrivia.types';

export const WATCH_PARTY_TRIVIA_LIMITS = {
  minQuestionsPerSession: 1,
  maxQuestionsPerSession: 20,
  defaultQuestionsPerSession: 5,
  minQuestionDurationSeconds: 10,
  maxQuestionDurationSeconds: 60,
  defaultQuestionDurationSeconds: 20,
  defaultPointsPerQuestion: 100,
  minOptionsPerQuestion: 2,
  maxOptionsPerQuestion: 4,
} as const;

export const WATCH_PARTY_TRIVIA_DEFAULT_SCORING: WatchPartyTriviaScoringConfig = {
  defaultPointsPerQuestion: WATCH_PARTY_TRIVIA_LIMITS.defaultPointsPerQuestion,
  allowAnswerChanges: false,
  showCorrectAnswerAfterQuestion: true,
  showLeaderboardAfterEachQuestion: true,
  showFinalLeaderboard: true,
  allowLateJoin: true,
};

export const WATCH_PARTY_TRIVIA_SESSION_TRANSITIONS: Record<
  WatchPartyTriviaSessionStatus,
  readonly WatchPartyTriviaSessionStatus[]
> = {
  DRAFT: ['READY', 'ACTIVE', 'CANCELED'],
  READY: ['ACTIVE', 'CANCELED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELED', 'EXPIRED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'CANCELED', 'EXPIRED'],
  COMPLETED: [],
  CANCELED: [],
  EXPIRED: [],
};

export const WATCH_PARTY_TRIVIA_QUESTION_TRANSITIONS: Record<
  WatchPartyTriviaQuestionStatus,
  readonly WatchPartyTriviaQuestionStatus[]
> = {
  DRAFT: ['PUBLISHED', 'ANSWERING'],
  PUBLISHED: ['ANSWERING', 'LOCKED'],
  ANSWERING: ['LOCKED'],
  LOCKED: ['REVEALED', 'COMPLETED'],
  REVEALED: ['COMPLETED'],
  COMPLETED: [],
};

export const WATCH_PARTY_TRIVIA_CATEGORIES: readonly {
  id: WatchPartyTriviaCategory;
  label: string;
}[] = [
  {id: 'MOVIE_KNOWLEDGE', label: 'Movie Knowledge'},
  {id: 'ACTORS', label: 'Actors & Actresses'},
  {id: 'DIRECTORS', label: 'Directors'},
  {id: 'CHARACTERS', label: 'Movie Characters'},
  {id: 'RELEASE_YEARS', label: 'Release Years'},
  {id: 'GENERAL_ENTERTAINMENT', label: 'General Entertainment'},
];

export const WATCH_PARTY_TRIVIA_TEST_IDS = {
  panel: 'watch-party-trivia-panel',
  createButton: 'watch-party-trivia-create-button',
  createForm: 'watch-party-trivia-create-form',
  startButton: 'watch-party-trivia-start-button',
  cancelCreateButton: 'watch-party-trivia-cancel-create-button',
  questionCard: 'watch-party-trivia-question-card',
  optionButtonPrefix: 'watch-party-trivia-option-',
  submitAnswerButton: 'watch-party-trivia-submit-answer-button',
  lockQuestionButton: 'watch-party-trivia-lock-question-button',
  revealAnswerButton: 'watch-party-trivia-reveal-answer-button',
  nextQuestionButton: 'watch-party-trivia-next-question-button',
  endSessionButton: 'watch-party-trivia-end-session-button',
  leaderboardContainer: 'watch-party-trivia-leaderboard',
  emptyState: 'watch-party-trivia-empty-state',
  errorBanner: 'watch-party-trivia-error-banner',
} as const;
