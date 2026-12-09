/**
 * Watch Party Trivia Firestore Persistence Models (Firebase Day 1)
 * Separates participant-readable question documents from privileged answer secrets.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyTriviaCategory,
  WatchPartyTriviaDifficulty,
  WatchPartyTriviaOption,
  WatchPartyTriviaQuestionStatus,
  WatchPartyTriviaScoringConfig,
  WatchPartyTriviaSessionStatus,
} from './watchPartyTrivia.types';
import {FirestoreTimestampLike} from '../../shared/types/watchPartyEngagement.firestore.types';

export interface FirestoreTriviaSession {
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
  createdAt: FirestoreTimestampLike;
  startedAt?: FirestoreTimestampLike | null;
  endedAt?: FirestoreTimestampLike | null;
  canceledAt?: FirestoreTimestampLike | null;
  updatedAt: FirestoreTimestampLike;
  correlationId: string;
  schemaVersion: 1;
}

/**
 * Participant-readable question document.
 * NEVER includes correctOptionId or explanation before reveal.
 */
export interface FirestoreTriviaQuestion {
  questionId: string;
  triviaSessionId: string;
  roomId: string;
  questionText: string;
  questionType: 'multiple_choice';
  options: WatchPartyTriviaOption[];
  category: WatchPartyTriviaCategory;
  difficulty: WatchPartyTriviaDifficulty;
  displayOrder: number;
  points: number;
  timeLimitSeconds: number;
  questionStatus: WatchPartyTriviaQuestionStatus;
  publishedAt?: FirestoreTimestampLike | null;
  deadlineAt?: FirestoreTimestampLike | null;
  lockedAt?: FirestoreTimestampLike | null;
  revealedAt?: FirestoreTimestampLike | null;
  createdAt: FirestoreTimestampLike;
}

/**
 * Privileged server-only / host-only document storing the authoritative correctOptionId.
 * Participants are denied read access via Firestore Security Rules.
 */
export interface FirestoreTriviaQuestionSecret {
  questionId: string;
  triviaSessionId: string;
  roomId: string;
  correctOptionId: string;
  explanation?: string;
}

export interface FirestoreTriviaAnswer {
  answerId: string;
  clientAnswerId?: string;
  triviaSessionId: string;
  questionId: string;
  roomId: string;
  roomSessionId: string;
  participantId: string;
  userId?: string;
  profileId?: string;
  selectedOptionId: string;
  submittedAt: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike | null;
  isCorrect?: boolean;
  pointsAwarded?: number;
  responseStatus: 'accepted' | 'rejected';
  correlationId: string;
}

export interface FirestoreTriviaScore {
  triviaSessionId: string;
  participantId: string;
  userId?: string;
  profileId?: string;
  displayName: string;
  totalPoints: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  totalAnsweredQuestions: number;
  accuracyPercentage: number;
  rank: number;
  updatedAt: FirestoreTimestampLike;
}

export interface FirestoreTriviaResult {
  triviaSessionId: string;
  roomId: string;
  roomSessionId: string;
  winnerParticipantIds: string[];
  isTie: boolean;
  isFinal: boolean;
  calculatedAt: FirestoreTimestampLike;
}
