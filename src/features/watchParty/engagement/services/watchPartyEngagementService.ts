import {watchPartyApi} from '../../services/watchPartyApi';
import {WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS} from '../constants/watchPartyEngagement.constants';
import {WatchPartyEngagementEventHandler} from '../types/watchPartyEngagementEvent.types';
import {WatchPartyEngagementAction, WatchPartyEngagementConnectionState, WatchPartyEngagementContext, WatchPartyEngagementResult, WatchPartyEngagementSettings} from '../types/watchPartyEngagement.types';
import {validateEngagementContext, validateEngagementSettings} from '../utils/watchPartyEngagementValidation';
import {watchPartyEngagementMockTransport} from './watchPartyEngagementMockTransport';
import {canPerformWatchPartyEngagementAction} from './watchPartyEngagementPermissionService';
import {WatchPartyEngagementEventService} from './watchPartyEngagementEventService';

const settingsByRoomSession = new Map<string, WatchPartyEngagementSettings>();
const correlation = () => `eng-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const keyFor = (context: WatchPartyEngagementContext) => `${context.roomId}:${context.roomSessionId}`;
export class WatchPartyEngagementService {
  private readonly eventService = new WatchPartyEngagementEventService();
  private readonly subscriptions = new Map<string, {transportSubscriptionId: string; handlers: Map<string, WatchPartyEngagementEventHandler>; context: WatchPartyEngagementContext}>();
  private readonly subscriptionOwners = new Map<string, string>();
  async initialize(context: WatchPartyEngagementContext): Promise<WatchPartyEngagementResult<WatchPartyEngagementSettings>> {
    const correlationId = correlation(); const invalid = validateEngagementContext(context);
    if (invalid) return {success: false, errorCode: 'INVALID_ROOM_CONTEXT', message: invalid, correlationId};
    try {
      const [roomResponse, participantsResponse] = await Promise.all([watchPartyApi.getRoomDetails(context.roomId), watchPartyApi.getParticipants(context.roomId)]);
      const room = roomResponse.data;
      if (room.status === 'expired') return {success: false, errorCode: 'ROOM_EXPIRED', message: 'This Watch Party has expired.', correlationId};
      if (room.status === 'ended') return {success: false, errorCode: 'ROOM_CLOSED', message: 'This Watch Party has ended.', correlationId};
      if (context.roomSessionId !== `session_${room.id}`) return {success: false, errorCode: 'INVALID_ROOM_SESSION', message: 'Room session is invalid.', correlationId};
      if (!participantsResponse.data.some(p => p.id === context.participantId)) return {success: false, errorCode: 'PARTICIPANT_NOT_AUTHORIZED', message: 'Participant is not in this room.', correlationId};
      const settings = settingsByRoomSession.get(keyFor(context)) || {...WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS};
      settingsByRoomSession.set(keyFor(context), settings); await watchPartyEngagementMockTransport.connect(context);
      return {success: true, data: {...settings}, correlationId};
    } catch { return {success: false, errorCode: 'TRANSPORT_CONNECTION_FAILED', message: 'Engagement is temporarily unavailable.', retryable: true, correlationId}; }
  }
  getSettings(context: WatchPartyEngagementContext): WatchPartyEngagementSettings { return {...(settingsByRoomSession.get(keyFor(context)) || WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS)}; }
  async canPerform(context: WatchPartyEngagementContext, action: WatchPartyEngagementAction): Promise<boolean> {
    try { const [room, participants] = await Promise.all([watchPartyApi.getRoomDetails(context.roomId), watchPartyApi.getParticipants(context.roomId)]); return canPerformWatchPartyEngagementAction(action, {room: room.data, participant: participants.data.find(p => p.id === context.participantId) || null, context, settings: this.getSettings(context)}); } catch { return false; }
  }
  async updateSettings(context: WatchPartyEngagementContext, update: WatchPartyEngagementSettings): Promise<WatchPartyEngagementResult<WatchPartyEngagementSettings>> {
    const correlationId = correlation(); const validation = validateEngagementSettings(update);
    if (validation) return {success: false, errorCode: 'INVALID_SETTINGS', message: validation, correlationId};
    if (!(await this.canPerform(context, 'update_engagement_settings'))) return {success: false, errorCode: 'PARTICIPANT_NOT_AUTHORIZED', message: 'Only the room host can update engagement settings.', correlationId};
    settingsByRoomSession.set(keyFor(context), {...update}); return {success: true, data: {...update}, correlationId};
  }
  subscribe(context: WatchPartyEngagementContext, handler: WatchPartyEngagementEventHandler): string {
    const roomKey = keyFor(context); let subscription = this.subscriptions.get(roomKey);
    if (!subscription) {
      const handlers = new Map<string, WatchPartyEngagementEventHandler>();
      const transportSubscriptionId = watchPartyEngagementMockTransport.subscribe(context.roomId, event => {
        const processed = this.eventService.process(event, context);
        if (processed.success && processed.data) handlers.forEach(listener => listener(processed.data!));
      });
      subscription = {transportSubscriptionId, handlers, context}; this.subscriptions.set(roomKey, subscription);
    }
    const subscriptionId = `${roomKey}:subscriber-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    subscription.handlers.set(subscriptionId, handler); this.subscriptionOwners.set(subscriptionId, roomKey); return subscriptionId;
  }
  unsubscribe(subscriptionId: string): void {
    const roomKey = this.subscriptionOwners.get(subscriptionId); if (!roomKey) return;
    const subscription = this.subscriptions.get(roomKey); subscription?.handlers.delete(subscriptionId); this.subscriptionOwners.delete(subscriptionId);
    if (subscription && !subscription.handlers.size) { watchPartyEngagementMockTransport.unsubscribe(subscription.transportSubscriptionId); this.subscriptions.delete(roomKey); }
  }
  getConnectionState(roomId: string): WatchPartyEngagementConnectionState { return watchPartyEngagementMockTransport.getConnectionState(roomId); }
  async cleanup(context: WatchPartyEngagementContext): Promise<void> { const roomKey = keyFor(context); const subscription = this.subscriptions.get(roomKey); if (subscription) { watchPartyEngagementMockTransport.unsubscribe(subscription.transportSubscriptionId); subscription.handlers.forEach((_handler, id) => this.subscriptionOwners.delete(id)); this.subscriptions.delete(roomKey); } await watchPartyEngagementMockTransport.disconnect(context.roomId); settingsByRoomSession.delete(roomKey); this.eventService.clearRoom(context.roomId, context.roomSessionId); }
  resetForTests(): void { settingsByRoomSession.clear(); this.subscriptions.clear(); this.subscriptionOwners.clear(); watchPartyEngagementMockTransport.reset(); }
}
export const watchPartyEngagementService = new WatchPartyEngagementService();
