/**
 * Watch Party Trivia Domain Models (Day 6)
 * Strongly typed models for trivia sessions, questions, answers, scores, and leaderboards.
 * LogiXstream Amazon Vega OS React Native Application
 */

export type WatchPartyTriviaSessionStatus =
  | 'DRAFT'
  | 'READY'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELED'
  | 'EXPIRED';

export type WatchPartyTriviaQuestionStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ANSWERING'
  | 'LOCKED'
  | 'REVEALED'
  | 'COMPLETED';

export type WatchPartyTriviaCategory =
  | 'MOVIE_KNOWLEDGE'
  | 'ACTORS'
  | 'DIRECTORS'
  | 'CHARACTERS'
  | 'RELEASE_YEARS'
  | 'GENERAL_ENTERTAINMENT';

export type WatchPartyTriviaDifficulty = 'easy' | 'medium' | 'hard';

export interface WatchPartyTriviaOption {
  optionId: string;
  optionText: string;
  displayOrder: number;
}

export interface WatchPartyTriviaQuestion {
  questionId: string;
  triviaSessionId: string;
  questionText: string;
  questionType: 'multiple_choice';
  options: WatchPartyTriviaOption[];
  correctOptionId: string;
  explanation?: string;
  category: WatchPartyTriviaCategory;
  difficulty: WatchPartyTriviaDifficulty;
  displayOrder: number;
  points: number;
  timeLimitSeconds: number;
  questionStatus: WatchPartyTriviaQuestionStatus;
  publishedAt?: string;
  deadlineAt?: string;
  lockedAt?: string;
  revealedAt?: string;
  createdAt: string;
}

/**
 * Participant-facing question projection without correctOptionId or explanation
 * before the reveal stage.
 */
export interface WatchPartyTriviaPublicQuestion {
  questionId: string;
  triviaSessionId: string;
  questionText: string;
  questionType: 'multiple_choice';
  options: WatchPartyTriviaOption[];
  category: WatchPartyTriviaCategory;
  difficulty: WatchPartyTriviaDifficulty;
  displayOrder: number;
  points: number;
  timeLimitSeconds: number;
  questionStatus: WatchPartyTriviaQuestionStatus;
  publishedAt?: string;
  deadlineAt?: string;
}

export interface WatchPartyTriviaScoringConfig {
  defaultPointsPerQuestion: number;
  allowAnswerChanges: boolean;
  showCorrectAnswerAfterQuestion: boolean;
  showLeaderboardAfterEachQuestion: boolean;
  showFinalLeaderboard: boolean;
  allowLateJoin: boolean;
}

export interface WatchPartyTriviaSession {
  triviaSessionId: string;
  clientSessionId?: string;
  roomId: string;
  roomSessionId: string;
  createdByParticipantId: string;
  sessionStatus: WatchPartyTriviaSessionStatus;
  sessionTitle: string;
  category: WatchPartyTriviaCategory;
  difficulty?: WatchPartyTriviaDifficulty;
  questionCount: number;
  currentQuestionIndex: number;
  questionDurationSeconds: number;
  scoringConfiguration: WatchPartyTriviaScoringConfig;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  canceledAt?: string;
  correlationId: string;
  schemaVersion: 1;
}

export interface WatchPartyTriviaAnswer {
  answerId: string;
  clientAnswerId?: string;
  triviaSessionId: string;
  questionId: string;
  roomId: string;
  roomSessionId: string;
  participantId: string;
  selectedOptionId: string;
  submittedAt: string;
  updatedAt?: string;
  isCorrect?: boolean;
  pointsAwarded?: number;
  responseStatus: 'accepted' | 'rejected';
  correlationId: string;
}

export interface WatchPartyTriviaParticipantScore {
  triviaSessionId: string;
  participantId: string;
  displayName: string;
  totalPoints: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  totalAnsweredQuestions: number;
  accuracyPercentage: number;
  rank: number;
  updatedAt: string;
}

export interface WatchPartyTriviaLeaderboard {
  triviaSessionId: string;
  roomId: string;
  roomSessionId: string;
  entries: WatchPartyTriviaParticipantScore[];
  winnerParticipantIds: string[];
  isTie: boolean;
  isFinal: boolean;
  calculatedAt: string;
}

export interface WatchPartyTriviaCreateInput {
  clientSessionId?: string;
  sessionTitle?: string;
  category: WatchPartyTriviaCategory;
  difficulty?: WatchPartyTriviaDifficulty;
  questionCount: number;
  questionDurationSeconds?: number;
  scoringConfiguration?: Partial<WatchPartyTriviaScoringConfig>;
}

export type WatchPartyTriviaErrorCode =
  | 'TRIVIA_DISABLED'
  | 'TRIVIA_SESSION_NOT_FOUND'
  | 'TRIVIA_SESSION_INVALID'
  | 'TRIVIA_SESSION_ALREADY_STARTED'
  | 'TRIVIA_SESSION_ALREADY_COMPLETED'
  | 'TRIVIA_PERMISSION_DENIED'
  | 'TRIVIA_QUESTION_NOT_FOUND'
  | 'TRIVIA_QUESTION_INVALID'
  | 'TRIVIA_QUESTION_NOT_ACTIVE'
  | 'TRIVIA_QUESTION_ALREADY_LOCKED'
  | 'TRIVIA_QUESTION_EXPIRED'
  | 'TRIVIA_INVALID_OPTION'
  | 'TRIVIA_ANSWER_ALREADY_SUBMITTED'
  | 'TRIVIA_ANSWER_SUBMISSION_FAILED'
  | 'TRIVIA_ROOM_INVALID'
  | 'TRIVIA_SESSION_MISMATCH'
  | 'TRIVIA_UNKNOWN_ERROR';

export interface WatchPartyTriviaOperationResult<T> {
  success: boolean;
  data?: T;
  errorCode?: WatchPartyTriviaErrorCode;
  message?: string;
  retryable?: boolean;
  correlationId: string;
}
