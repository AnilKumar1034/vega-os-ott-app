import {WATCH_PARTY_ENGAGEMENT_LIMITS} from '../constants/watchPartyEngagement.constants';
import {WatchPartyEngagementEvent} from '../types/watchPartyEngagementEvent.types';
import {WatchPartyEngagementContext, WatchPartyEngagementResult} from '../types/watchPartyEngagement.types';
import {validateEngagementEvent} from '../utils/watchPartyEngagementValidation';

export class WatchPartyEngagementEventService {
  private seen = new Map<string, number>();
  process(event: WatchPartyEngagementEvent, context: WatchPartyEngagementContext): WatchPartyEngagementResult<WatchPartyEngagementEvent> {
    const correlationId = event?.correlationId || 'unknown'; const invalid = validateEngagementEvent(event);
    if (invalid) return {success: false, errorCode: 'EVENT_VALIDATION_FAILED', message: invalid, correlationId};
    if (event.roomId !== context.roomId || event.roomSessionId !== context.roomSessionId) return {success: false, errorCode: 'STALE_EVENT', message: 'Event belongs to another room session.', correlationId};
    if (Date.now() - Date.parse(event.eventTimestamp) > WATCH_PARTY_ENGAGEMENT_LIMITS.maxEventAgeMs) return {success: false, errorCode: 'STALE_EVENT', message: 'Event is too old to process.', correlationId};
    const key = `${event.roomId}:${event.roomSessionId}:${event.eventId}`;
    if (this.seen.has(key)) return {success: false, errorCode: 'DUPLICATE_EVENT', message: 'Event was already processed.', correlationId};
    this.seen.set(key, Date.now());
    while (this.seen.size > WATCH_PARTY_ENGAGEMENT_LIMITS.maxDeduplicationEntries) this.seen.delete(this.seen.keys().next().value as string);
    return {success: true, data: event, correlationId};
  }
  clearRoom(roomId: string, sessionId?: string): void { const prefix = `${roomId}:${sessionId || ''}`; this.seen.forEach((_value, key) => { if (key.startsWith(prefix)) this.seen.delete(key); }); }
}
