import {WatchPartyParticipant, WatchPartyRoom} from '../../types/watchParty.types';

export type WatchPartyEngagementFeature = 'chat' | 'reactions' | 'activity_feed' | 'polls' | 'trivia';
export type WatchPartyEngagementAction =
  | 'view_engagement' | 'view_activity_feed' | 'send_chat_message' | 'send_reaction'
  | 'create_poll' | 'vote_in_poll' | 'close_poll' | 'start_trivia'
  | 'submit_trivia_answer' | 'control_trivia' | 'update_engagement_settings';
export type WatchPartyEngagementLifecycleState =
  | 'initializing' | 'ready' | 'connecting' | 'connected' | 'disconnected'
  | 'reconnecting' | 'disabled' | 'closing' | 'closed' | 'error';
export type WatchPartyEngagementConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface WatchPartyEngagementContext {
  roomId: string;
  /** Existing playback session ID also scopes this room incarnation. */
  roomSessionId: string;
  participantId: string;
  participantRole: 'host' | 'participant';
  activeProfileId?: string;
  playbackSessionId?: string;
  contentId?: string;
  isAuthenticated: boolean;
  isKidsProfile?: boolean;
}

export interface WatchPartyEngagementSettings {
  chatEnabled: boolean;
  reactionsEnabled: boolean;
  activityFeedEnabled: boolean;
  pollsEnabled: boolean;
  triviaEnabled: boolean;
  participantPollCreationEnabled: boolean;
  allowVoteChanges: boolean;
  maximumMessageLength: number;
  maximumMessagesPerMinute: number;
  maximumReactionsPerMinute: number;
  maximumActiveReactions: number;
  maximumActivityFeedEntries: number;
  maximumPollOptions: number;
  maximumActivePolls: number;
  maximumTriviaQuestions: number;
}

export type WatchPartyEngagementErrorCode =
  | 'INVALID_ROOM_CONTEXT' | 'INVALID_ROOM_SESSION' | 'PARTICIPANT_NOT_AUTHORIZED'
  | 'ENGAGEMENT_FEATURE_DISABLED' | 'TRANSPORT_CONNECTION_FAILED' | 'TRANSPORT_DISCONNECTED'
  | 'EVENT_VALIDATION_FAILED' | 'DUPLICATE_EVENT' | 'STALE_EVENT' | 'INVALID_SETTINGS'
  | 'ROOM_CLOSED' | 'ROOM_EXPIRED' | 'PROFILE_CONTEXT_CHANGED' | 'UNKNOWN_ENGAGEMENT_ERROR';

export interface WatchPartyEngagementResult<T> {
  success: boolean;
  data?: T;
  errorCode?: WatchPartyEngagementErrorCode;
  message?: string;
  retryable?: boolean;
  correlationId: string;
}

export interface WatchPartyEngagementAuthorizationContext {
  room: WatchPartyRoom;
  participant: WatchPartyParticipant | null;
  context: WatchPartyEngagementContext;
  settings: WatchPartyEngagementSettings;
}
