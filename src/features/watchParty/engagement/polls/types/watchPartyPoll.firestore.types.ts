/**
 * Watch Party Poll Firestore Persistence Models (Firebase Day 1)
 * Separates Firestore persistence representation from application domain models.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyPollOption,
  WatchPartyPollResultsVisibility,
  WatchPartyPollStatus,
  WatchPartyPollVotePolicy,
  WatchPartyPollVoteStatus,
} from './watchPartyPoll.types';
import {FirestoreTimestampLike} from '../../shared/types/watchPartyEngagement.firestore.types';

export interface FirestorePoll {
  pollId: string;
  clientPollId?: string;
  roomId: string;
  roomSessionId: string;
  createdByParticipantId: string;
  createdByRole: 'host' | 'participant';
  question: string;
  options: WatchPartyPollOption[];
  pollStatus: WatchPartyPollStatus;
  createdAt: FirestoreTimestampLike;
  publishedAt?: FirestoreTimestampLike | null;
  expiresAt?: FirestoreTimestampLike | null;
  closedAt?: FirestoreTimestampLike | null;
  canceledAt?: FirestoreTimestampLike | null;
  updatedAt: FirestoreTimestampLike;
  totalVoteCount: number;
  resultsVisibility: WatchPartyPollResultsVisibility;
  votePolicy: WatchPartyPollVotePolicy;
  correlationId: string;
  schemaVersion: 1;
}

export interface FirestorePollVote {
  voteId: string;
  clientVoteId?: string;
  pollId: string;
  roomId: string;
  roomSessionId: string;
  participantId: string;
  userId?: string;
  profileId?: string;
  selectedOptionId: string;
  submittedAt: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike | null;
  correlationId: string;
  voteStatus: WatchPartyPollVoteStatus;
}
