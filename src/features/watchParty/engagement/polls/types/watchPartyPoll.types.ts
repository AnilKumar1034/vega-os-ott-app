/**
 * Watch Party Poll Domain Models (Day 5)
 * Strongly typed models for interactive polls, options, votes, and results.
 * LogiXstream Amazon Vega OS React Native Application
 */

export type WatchPartyPollStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'EXPIRED' | 'CANCELED';

export type WatchPartyPollResultsVisibility = 'AFTER_CLOSE' | 'LIVE' | 'HOST_ONLY';

export type WatchPartyPollVotePolicy = 'SINGLE_VOTE' | 'ALLOW_CHANGE';

export interface WatchPartyPollOption {
  optionId: string;
  optionText: string;
  displayOrder: number;
}

export interface WatchPartyPoll {
  pollId: string;
  clientPollId?: string;
  roomId: string;
  roomSessionId: string;
  createdByParticipantId: string;
  createdByRole: 'host' | 'participant';
  question: string;
  options: WatchPartyPollOption[];
  pollStatus: WatchPartyPollStatus;
  createdAt: string;
  publishedAt?: string;
  expiresAt?: string;
  closedAt?: string;
  canceledAt?: string;
  totalVoteCount: number;
  resultsVisibility: WatchPartyPollResultsVisibility;
  votePolicy: WatchPartyPollVotePolicy;
  correlationId: string;
  schemaVersion: 1;
}

export type WatchPartyPollVoteStatus = 'pending' | 'accepted' | 'rejected';

export interface WatchPartyPollVote {
  voteId: string;
  clientVoteId?: string;
  pollId: string;
  roomId: string;
  roomSessionId: string;
  participantId: string;
  optionId: string;
  submittedAt: string;
  updatedAt?: string;
  correlationId: string;
  voteStatus: WatchPartyPollVoteStatus;
}

export interface WatchPartyPollOptionResult {
  pollId: string;
  optionId: string;
  optionText: string;
  voteCount: number;
  percentage: number;
  isWinningOption: boolean;
  isTie: boolean;
}

export interface WatchPartyPollResults {
  pollId: string;
  roomId: string;
  roomSessionId: string;
  totalVoteCount: number;
  options: WatchPartyPollOptionResult[];
  winningOptionIds: string[];
  isTie: boolean;
  calculatedAt: string;
}

export interface WatchPartyPollCreateInput {
  clientPollId?: string;
  question: string;
  options: Array<{optionId?: string; optionText: string; displayOrder?: number}>;
  durationSeconds?: number;
  resultsVisibility?: WatchPartyPollResultsVisibility;
}

export type WatchPartyPollErrorCode =
  | 'POLL_INITIALIZATION_FAILED'
  | 'POLL_CREATION_FAILED'
  | 'POLL_VALIDATION_FAILED'
  | 'POLL_QUESTION_INVALID'
  | 'POLL_OPTIONS_INVALID'
  | 'POLL_PERMISSION_DENIED'
  | 'POLL_DISABLED'
  | 'POLL_NOT_FOUND'
  | 'POLL_ALREADY_PUBLISHED'
  | 'POLL_ALREADY_CLOSED'
  | 'POLL_EXPIRED'
  | 'POLL_CANCELED'
  | 'POLL_ACTIVE_LIMIT_REACHED'
  | 'POLL_VOTE_FAILED'
  | 'POLL_DUPLICATE_VOTE'
  | 'POLL_VOTE_NOT_ALLOWED'
  | 'POLL_OPTION_INVALID'
  | 'POLL_RESULTS_FAILED'
  | 'POLL_TRANSPORT_UNAVAILABLE'
  | 'POLL_ROOM_INVALID'
  | 'POLL_SESSION_INVALID'
  | 'POLL_PROFILE_CHANGED'
  | 'POLL_UNKNOWN_ERROR';

export interface WatchPartyPollOperationResult<T> {
  success: boolean;
  data?: T;
  errorCode?: WatchPartyPollErrorCode;
  message?: string;
  retryable?: boolean;
  correlationId: string;
}
