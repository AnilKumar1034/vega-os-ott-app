import {WatchPartyEngagementFeature} from './watchPartyEngagement.types';

export type WatchPartyEngagementEventType =
  | 'engagement_settings_updated' | 'chat_message_received' | 'reaction_received'
  | 'reaction_acknowledged' | 'reaction_delivery_failed'
  | 'activity_received' | 'poll_created' | 'poll_published'
  | 'poll_vote_submitted' | 'poll_vote_updated' | 'poll_closed'
  | 'poll_expired' | 'poll_canceled' | 'poll_results_updated'
  | 'trivia_session_created' | 'trivia_started' | 'trivia_session_completed'
  | 'trivia_session_canceled' | 'trivia_question_published' | 'trivia_question_locked'
  | 'trivia_answer_submitted' | 'trivia_answer_revealed' | 'trivia_leaderboard_updated';

export interface WatchPartyEngagementEvent<TPayload = unknown> {
  eventId: string;
  eventType: WatchPartyEngagementEventType;
  feature: WatchPartyEngagementFeature | 'room_engagement';
  roomId: string;
  roomSessionId: string;
  participantId?: string;
  eventTimestamp: string;
  /** Only supplied by a transport with ordering guarantees. */
  eventSequence?: number;
  correlationId: string;
  schemaVersion: 1;
  source: 'mock' | 'remote';
  payload: TPayload;
}

export type WatchPartyEngagementEventHandler = (event: WatchPartyEngagementEvent) => void;
