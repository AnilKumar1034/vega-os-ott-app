import {WatchPartyEngagementEvent} from '../types/watchPartyEngagementEvent.types';
import {WatchPartyEngagementContext, WatchPartyEngagementSettings} from '../types/watchPartyEngagement.types';

const positiveKeys: (keyof WatchPartyEngagementSettings)[] = [
  'maximumMessageLength', 'maximumMessagesPerMinute', 'maximumReactionsPerMinute',
  'maximumActiveReactions', 'maximumActivityFeedEntries', 'maximumPollOptions',
  'maximumActivePolls', 'maximumTriviaQuestions',
];
export const validateEngagementContext = (value: WatchPartyEngagementContext): string | null => {
  if (!value?.roomId?.trim() || !value.roomSessionId?.trim() || !value.participantId?.trim()) return 'A room, room session, and participant are required.';
  if (value.participantRole !== 'host' && value.participantRole !== 'participant') return 'Participant role is invalid.';
  return null;
};
export const validateEngagementSettings = (settings: WatchPartyEngagementSettings): string | null => {
  if (!settings || typeof settings !== 'object') return 'Settings are required.';
  for (const key of positiveKeys) if (!Number.isFinite(settings[key] as number) || (settings[key] as number) <= 0) return `${key} must be a positive number.`;
  return null;
};
export const validateEngagementEvent = (event: WatchPartyEngagementEvent): string | null => {
  if (!event?.eventId || !event.roomId || !event.roomSessionId || !event.correlationId) return 'Event identity and room scope are required.';
  if (event.schemaVersion !== 1 || !event.eventType || !event.feature || !event.source) return 'Event contract is unsupported.';
  if (Number.isNaN(Date.parse(event.eventTimestamp)) || typeof event.payload !== 'object' || event.payload === null) return 'Event timestamp or payload is invalid.';
  return null;
};
