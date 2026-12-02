import {analyticsService} from '../../../../../analytics';
import {WatchPartyEngagementEvent} from '../../types/watchPartyEngagementEvent.types';
import {watchPartyEngagementMockTransport} from '../../services/watchPartyEngagementMockTransport';
import {watchPartyEngagementService} from '../../services/watchPartyEngagementService';
import {WATCH_PARTY_REACTIONS} from '../constants/watchPartyReaction.constants';
import {WatchPartyReaction, WatchPartyReactionContext, WatchPartyReactionResult} from '../types/watchPartyReaction.types';
import {reactionForType, validateReaction, validateReactionType} from '../utils/watchPartyReactionValidation';

const reactions = new Map<string, WatchPartyReaction[]>();
const sending = new Set<string>(); const timestamps = new Map<string, number[]>();
const key = (context: WatchPartyReactionContext) => `${context.roomId}:${context.roomSessionId}`;
const id = (prefix = 'reaction') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const result = <T>(data?: T, errorCode?: any, message?: string): WatchPartyReactionResult<T> => ({success: !errorCode, data, errorCode, message, correlationId: id('reaction-correlation')});
const insert = (context: WatchPartyReactionContext, reaction: WatchPartyReaction) => {
  const all = reactions.get(key(context)) || []; const index = all.findIndex(item => item.reactionId === reaction.reactionId || item.clientReactionId === reaction.clientReactionId);
  if (index < 0) all.push(reaction); else all[index] = {...all[index], ...reaction};
  reactions.set(key(context), all.slice(-100));
};

export class WatchPartyReactionService {
  async send(context: WatchPartyReactionContext, type: unknown, clientReactionId = id('client-reaction')): Promise<WatchPartyReactionResult<WatchPartyReaction>> {
    if (!validateReactionType(type)) return result<WatchPartyReaction>(undefined, 'EVENT_VALIDATION_FAILED', 'That reaction is not available.');
    if (sending.has(clientReactionId)) return result<WatchPartyReaction>(undefined, 'DUPLICATE_EVENT', 'This reaction is already being sent.');
    const initialized = await watchPartyEngagementService.initialize(context);
    if (!initialized.success) return result<WatchPartyReaction>(undefined, initialized.errorCode, initialized.message);
    if (!(await watchPartyEngagementService.canPerform(context, 'send_reaction'))) return result<WatchPartyReaction>(undefined, 'PARTICIPANT_NOT_AUTHORIZED', 'Reactions are unavailable for this profile.');
    const settings = watchPartyEngagementService.getSettings(context);
    if (!settings.reactionsEnabled) return result<WatchPartyReaction>(undefined, 'ENGAGEMENT_FEATURE_DISABLED', 'Reactions are turned off.');
    const now = Date.now(); const recent = (timestamps.get(key(context)) || []).filter(time => now - time < 60000);
    if (recent.length >= settings.maximumReactionsPerMinute) {
      analyticsService.track('watch_party_reaction_rate_limited' as any, {reaction_type: type}).catch(() => {});
      return result<WatchPartyReaction>(undefined, 'ENGAGEMENT_FEATURE_DISABLED', 'Please wait before sending another reaction.');
    }
    const definition = reactionForType(type)!; const reaction: WatchPartyReaction = {
      reactionId: id(), clientReactionId, roomId: context.roomId, roomSessionId: context.roomSessionId, participantId: context.participantId,
      reactionType: definition.type, reactionValue: definition.value, createdAt: new Date().toISOString(), correlationId: id('reaction-correlation'),
      playbackSessionId: context.playbackSessionId, contentId: context.contentId, deliveryStatus: 'sending',
    };
    sending.add(clientReactionId); timestamps.set(key(context), [...recent, now]); insert(context, reaction);
    analyticsService.track('watch_party_reaction_send_started' as any, {reaction_type: type, role: context.participantRole}).catch(() => {});
    try {
      const event: WatchPartyEngagementEvent<WatchPartyReaction> = {eventId: id('reaction-event'), eventType: 'reaction_received', feature: 'reactions', roomId: context.roomId, roomSessionId: context.roomSessionId, participantId: context.participantId, eventTimestamp: reaction.createdAt, correlationId: reaction.correlationId, schemaVersion: 1, source: 'mock', payload: {...reaction, deliveryStatus: 'sent'}};
      await watchPartyEngagementMockTransport.publish(event);
      const sent = {...reaction, deliveryStatus: 'sent' as const}; insert(context, sent);
      analyticsService.track('watch_party_reaction_sent' as any, {reaction_type: type, role: context.participantRole}).catch(() => {});
      return result(sent);
    } catch {
      const failed = {...reaction, deliveryStatus: 'failed' as const}; insert(context, failed);
      analyticsService.track('watch_party_reaction_failed' as any, {reaction_type: type, error_category: 'transport'}).catch(() => {});
      return result(failed, 'TRANSPORT_DISCONNECTED', 'Reaction could not be delivered.');
    } finally { sending.delete(clientReactionId); }
  }
  subscribe(context: WatchPartyReactionContext, handler: (reaction: WatchPartyReaction) => void): string {
    return watchPartyEngagementService.subscribe(context, event => {
      if (event.eventType !== 'reaction_received' || event.feature !== 'reactions') return;
      const reaction = event.payload as WatchPartyReaction;
      if (validateReaction(reaction) || reaction.roomId !== context.roomId || reaction.roomSessionId !== context.roomSessionId) return;
      insert(context, {...reaction, deliveryStatus: 'sent'}); handler({...reaction, deliveryStatus: 'sent'});
      analyticsService.track('watch_party_reaction_received' as any, {reaction_type: reaction.reactionType}).catch(() => {});
    });
  }
  unsubscribe(subscriptionId: string): void { watchPartyEngagementService.unsubscribe(subscriptionId); }
  clear(context: WatchPartyReactionContext): void { reactions.delete(key(context)); timestamps.delete(key(context)); }
  getSupportedReactions() { return WATCH_PARTY_REACTIONS; }
}
export const watchPartyReactionService = new WatchPartyReactionService();
