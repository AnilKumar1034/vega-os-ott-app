/**
 * Watch Party Firebase Recovery Types (Firebase Day 5)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyPoll, WatchPartyPollVote} from '../../polls/types/watchPartyPoll.types';
import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaParticipantScore,
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaSession,
} from '../../trivia/types/watchPartyTrivia.types';

export type RecoveryState = 'idle' | 'recovering' | 'recovered' | 'failed' | 'invalidated';

export type RecoveryErrorClassification = 'transient' | 'permanent';

export type PendingOperationStatus = 'pending' | 'confirmed' | 'failed' | 'unknown';

export interface PendingOperationRecord {
  operationId: string;
  operationType: 'poll_vote' | 'trivia_answer' | 'poll_publish' | 'trivia_question_publish';
  roomId: string;
  roomSessionId: string;
  participantId: string;
  targetId: string;
  status: PendingOperationStatus;
  attempts: number;
  createdAt: string;
}

export interface RestoredEngagementState {
  roomId: string;
  roomSessionId: string;
  polls: WatchPartyPoll[];
  participantVotes: Record<string, WatchPartyPollVote | null>;
  triviaSession: WatchPartyTriviaSession | null;
  triviaQuestions: WatchPartyTriviaPublicQuestion[];
  participantAnswers: Record<string, WatchPartyTriviaAnswer | null>;
  triviaScores: WatchPartyTriviaParticipantScore[];
  restoredAt: string;
}
