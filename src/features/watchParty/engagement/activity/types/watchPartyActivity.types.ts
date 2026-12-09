/**
 * Watch Party Activity Feed Domain Models (Day 4)
 * Strongly typed activity projection over validated Watch Party engagement events.
 * Extensible for future Polls and Trivia without implementing them today.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyChatDeliveryStatus} from '../../chat/types/watchPartyChat.types';
import {WatchPartyEngagementContext, WatchPartyEngagementResult} from '../../types/watchPartyEngagement.types';
import {WatchPartyReactionType} from '../../reactions/types/watchPartyReaction.types';

export type WatchPartyActivityType =
  | 'CHAT_MESSAGE'
  | 'EMOJI_REACTION'
  | 'PARTICIPANT_JOINED'
  | 'PARTICIPANT_LEFT'
  | 'HOST_ANNOUNCEMENT'
  | 'ROOM_SYSTEM_EVENT'
  | 'POLL_PUBLISHED'
  | 'POLL_CLOSED'
  | 'POLL_EXPIRED'
  | 'TRIVIA_SESSION_STARTED'
  | 'TRIVIA_QUESTION_PUBLISHED'
  | 'TRIVIA_SESSION_COMPLETED';

export interface WatchPartyChatActivityPayload {
  messageId: string;
  participantId: string;
  displayName: string;
  messageText: string;
  createdAt: string;
  deliveryStatus?: WatchPartyChatDeliveryStatus;
}

export interface WatchPartyReactionActivityPayload {
  reactionId: string;
  participantId: string;
  displayName?: string;
  reactionType: WatchPartyReactionType;
  reactionValue: string;
  eventTimestamp: string;
}

export interface WatchPartyParticipantActivityPayload {
  participantId: string;
  displayName: string;
  eventType: 'joined' | 'left';
  timestamp: string;
  role?: 'host' | 'participant';
}

export interface WatchPartySystemActivityPayload {
  title: string;
  message: string;
  timestamp: string;
}

export interface WatchPartyPollActivityPayload {
  pollId: string;
  question: string;
  pollStatus: 'ACTIVE' | 'CLOSED' | 'EXPIRED';
  totalVoteCount: number;
  timestamp: string;
}

export interface WatchPartyTriviaActivityPayload {
  triviaSessionId: string;
  title: string;
  questionId?: string;
  timestamp: string;
}

export type WatchPartyActivityPayload =
  | WatchPartyChatActivityPayload
  | WatchPartyReactionActivityPayload
  | WatchPartyParticipantActivityPayload
  | WatchPartySystemActivityPayload
  | WatchPartyPollActivityPayload
  | WatchPartyTriviaActivityPayload;

export interface WatchPartyActivityBase<
  TType extends WatchPartyActivityType,
  TPayload extends WatchPartyActivityPayload,
> {
  activityId: string;
  sourceEventId: string;
  activityType: TType;
  roomId: string;
  roomSessionId: string;
  participantId?: string;
  participantDisplayName?: string;
  createdAt: string;
  eventTimestamp: string;
  eventSequence?: number;
  correlationId?: string;
  payload: TPayload;
}

export type WatchPartyActivityEntry =
  | WatchPartyActivityBase<'CHAT_MESSAGE', WatchPartyChatActivityPayload>
  | WatchPartyActivityBase<'EMOJI_REACTION', WatchPartyReactionActivityPayload>
  | WatchPartyActivityBase<'PARTICIPANT_JOINED', WatchPartyParticipantActivityPayload>
  | WatchPartyActivityBase<'PARTICIPANT_LEFT', WatchPartyParticipantActivityPayload>
  | WatchPartyActivityBase<'POLL_PUBLISHED', WatchPartyPollActivityPayload>
  | WatchPartyActivityBase<'POLL_CLOSED', WatchPartyPollActivityPayload>
  | WatchPartyActivityBase<'POLL_EXPIRED', WatchPartyPollActivityPayload>
  | WatchPartyActivityBase<'TRIVIA_SESSION_STARTED', WatchPartyTriviaActivityPayload>
  | WatchPartyActivityBase<'TRIVIA_QUESTION_PUBLISHED', WatchPartyTriviaActivityPayload>
  | WatchPartyActivityBase<'TRIVIA_SESSION_COMPLETED', WatchPartyTriviaActivityPayload>
  | WatchPartyActivityBase<'HOST_ANNOUNCEMENT', WatchPartySystemActivityPayload>
  | WatchPartyActivityBase<'ROOM_SYSTEM_EVENT', WatchPartySystemActivityPayload>;

export type WatchPartyActivityContext = WatchPartyEngagementContext;
export type WatchPartyActivityResult<T> = WatchPartyEngagementResult<T>;
export type WatchPartyEngagementTab = 'CHAT' | 'ACTIVITY' | 'POLLS' | 'TRIVIA';
