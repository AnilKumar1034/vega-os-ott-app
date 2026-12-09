/**
 * Watch Party Shared Firestore Types & Path Helpers (Firebase Day 1)
 * Room-scoped Firestore collection paths and shared timestamp/settings models.
 * LogiXstream Amazon Vega OS React Native Application
 */

import type {Timestamp} from 'firebase/firestore';

export type FirestoreTimestampLike = Timestamp | string | {seconds: number; nanoseconds: number};

export interface FirestoreEngagementSettings {
  roomId: string;
  roomSessionId: string;
  chatEnabled: boolean;
  reactionsEnabled: boolean;
  activityFeedEnabled: boolean;
  pollsEnabled: boolean;
  triviaEnabled: boolean;
  participantPollCreationEnabled: boolean;
  allowVoteChanges: boolean;
  maximumPollOptions: number;
  maximumActivePolls: number;
  maximumTriviaQuestions: number;
  updatedAt: FirestoreTimestampLike;
  updatedBy: string;
  schemaVersion: 1;
}

export const WATCH_PARTY_FIRESTORE_PATHS = {
  room: (roomId: string): string => `watchPartyRooms/${roomId}`,
  engagementSettings: (roomId: string): string =>
    `watchPartyRooms/${roomId}/engagementSettings`,
  polls: (roomId: string): string => `watchPartyRooms/${roomId}/polls`,
  poll: (roomId: string, pollId: string): string =>
    `watchPartyRooms/${roomId}/polls/${pollId}`,
  pollVotes: (roomId: string, pollId: string): string =>
    `watchPartyRooms/${roomId}/polls/${pollId}/votes`,
  pollVote: (roomId: string, pollId: string, voteId: string): string =>
    `watchPartyRooms/${roomId}/polls/${pollId}/votes/${voteId}`,
  triviaSessions: (roomId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions`,
  triviaSession: (roomId: string, sessionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}`,
  triviaQuestions: (roomId: string, sessionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}/questions`,
  triviaQuestion: (roomId: string, sessionId: string, questionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}/questions/${questionId}`,
  triviaQuestionSecrets: (roomId: string, sessionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}/questionSecrets`,
  triviaAnswers: (roomId: string, sessionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}/answers`,
  triviaScores: (roomId: string, sessionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}/scores`,
  triviaResults: (roomId: string, sessionId: string): string =>
    `watchPartyRooms/${roomId}/triviaSessions/${sessionId}/results`,
} as const;

export const assertValidFirestoreId = (value: string, label: string): void => {
  if (!value || typeof value !== 'string' || !value.trim() || value.includes('/')) {
    throw new Error(`Invalid Firestore ${label}: "${value}"`);
  }
};
