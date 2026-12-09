/**
 * Watch Party Activity Validation Utilities (Day 4)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyActivityEntry} from '../types/watchPartyActivity.types';

const SUPPORTED_TYPES = new Set([
  'CHAT_MESSAGE',
  'POLL_PUBLISHED',
  'POLL_CLOSED',
  'POLL_EXPIRED',
  'TRIVIA_SESSION_STARTED',
  'TRIVIA_QUESTION_PUBLISHED',
  'TRIVIA_SESSION_COMPLETED',
  'EMOJI_REACTION',
  'PARTICIPANT_JOINED',
  'PARTICIPANT_LEFT',
  'HOST_ANNOUNCEMENT',
  'ROOM_SYSTEM_EVENT',
]);

export const validateActivityEntry = (entry: WatchPartyActivityEntry | null | undefined): string | null => {
  if (!entry) return 'Activity entry is required.';
  if (!entry.activityId || typeof entry.activityId !== 'string') return 'Activity ID is required.';
  if (!entry.sourceEventId || typeof entry.sourceEventId !== 'string') return 'Source event ID is required.';
  if (!SUPPORTED_TYPES.has(entry.activityType)) return 'Unsupported activity type.';
  if (!entry.roomId || !entry.roomSessionId) return 'Room and session IDs are required.';
  if (!entry.eventTimestamp || Number.isNaN(Date.parse(entry.eventTimestamp))) return 'Valid event timestamp is required.';
  if (!entry.payload || typeof entry.payload !== 'object') return 'Activity payload is required.';
  return null;
};
