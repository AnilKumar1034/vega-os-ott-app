import {WatchPartyEngagementEvent} from '../../types/watchPartyEngagementEvent.types';
import {watchPartyEngagementMockTransport} from '../../services/watchPartyEngagementMockTransport';
import {watchPartyEngagementService} from '../../services/watchPartyEngagementService';
import {WATCH_PARTY_CHAT_LIMITS} from '../constants/watchPartyChat.constants';
import {WatchPartyChatContext, WatchPartyChatHistoryPage, WatchPartyChatMessage, WatchPartyChatResult} from '../types/watchPartyChat.types';
import {normalizeChatText, validateChatText} from '../utils/watchPartyChatValidation';

const history = new Map<string, WatchPartyChatMessage[]>(); const sending = new Set<string>(); const timestamps = new Map<string, number[]>();
const key = (c: WatchPartyChatContext) => `${c.roomId}:${c.roomSessionId}`;
const id = () => `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const result = <T>(data?: T, errorCode?: any, message?: string): WatchPartyChatResult<T> => ({success: !errorCode, data, errorCode, message, correlationId: id()});
const insert = (context: WatchPartyChatContext, message: WatchPartyChatMessage) => {
  const all = history.get(key(context)) || []; const index = all.findIndex(m => m.messageId === message.messageId || m.clientMessageId === message.clientMessageId);
  if (index >= 0) all[index] = {...all[index], ...message}; else all.push(message);
  all.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.messageId.localeCompare(b.messageId));
  history.set(key(context), all.slice(-WATCH_PARTY_CHAT_LIMITS.maxHistory));
};
export class WatchPartyChatService {
  async getHistory(context: WatchPartyChatContext, cursor?: string): Promise<WatchPartyChatResult<WatchPartyChatHistoryPage>> {
    const initialized = await watchPartyEngagementService.initialize(context); if (!initialized.success) return result<WatchPartyChatHistoryPage>(undefined, initialized.errorCode, initialized.message);
    if (!(await watchPartyEngagementService.canPerform(context, 'view_engagement'))) return result<WatchPartyChatHistoryPage>(undefined, 'PARTICIPANT_NOT_AUTHORIZED', 'Chat is unavailable.');
    const messages = history.get(key(context)) || []; const end = cursor ? Number(cursor) : messages.length; const start = Math.max(0, end - WATCH_PARTY_CHAT_LIMITS.pageSize);
    return result({messages: messages.slice(start, end), nextCursor: start ? String(start) : undefined});
  }
  async send(context: WatchPartyChatContext, displayName: string, text: unknown, clientMessageId = id()): Promise<WatchPartyChatResult<WatchPartyChatMessage>> {
    const settings = watchPartyEngagementService.getSettings(context); const error = validateChatText(text, settings.maximumMessageLength);
    if (error) return result<WatchPartyChatMessage>(undefined, normalizeChatText(text) ? 'CHAT_MESSAGE_TOO_LONG' : 'CHAT_MESSAGE_EMPTY', error);
    if (sending.has(clientMessageId)) return result<WatchPartyChatMessage>(undefined, 'DUPLICATE_EVENT', 'This message is already being sent.');
    if (!(await watchPartyEngagementService.canPerform(context, 'send_chat_message'))) return result<WatchPartyChatMessage>(undefined, 'PARTICIPANT_NOT_AUTHORIZED', 'Chat is unavailable for this profile.');
    const now = Date.now(); const recent = (timestamps.get(key(context)) || []).filter(t => now - t < 60000);
    if (recent.length >= settings.maximumMessagesPerMinute) return result<WatchPartyChatMessage>(undefined, 'ENGAGEMENT_FEATURE_DISABLED', 'Please wait before sending another message.');
    sending.add(clientMessageId); timestamps.set(key(context), [...recent, now]);
    const message: WatchPartyChatMessage = {messageId: id(), clientMessageId, roomId: context.roomId, roomSessionId: context.roomSessionId, participantId: context.participantId, displayName, messageText: normalizeChatText(text) as string, messageType: 'text', createdAt: new Date().toISOString(), deliveryStatus: 'sending', correlationId: id()}; insert(context, message);
    try { const event: WatchPartyEngagementEvent<WatchPartyChatMessage> = {eventId: id(), eventType: 'chat_message_received', feature: 'chat', roomId: context.roomId, roomSessionId: context.roomSessionId, participantId: context.participantId, eventTimestamp: message.createdAt, correlationId: message.correlationId, schemaVersion: 1, source: 'mock', payload: {...message, deliveryStatus: 'sent'}}; await watchPartyEngagementMockTransport.publish(event); const sent = {...message, deliveryStatus: 'sent' as const}; insert(context, sent); return result(sent); } catch { const failed = {...message, deliveryStatus: 'failed' as const}; insert(context, failed); return result(failed, 'TRANSPORT_DISCONNECTED', 'Message could not be delivered.'); } finally { sending.delete(clientMessageId); }
  }
  async retry(context: WatchPartyChatContext, message: WatchPartyChatMessage): Promise<WatchPartyChatResult<WatchPartyChatMessage>> { if (message.participantId !== context.participantId) return result<WatchPartyChatMessage>(undefined, 'PARTICIPANT_NOT_AUTHORIZED', 'Only your messages can be retried.'); return this.send(context, message.displayName, message.messageText, message.clientMessageId); }
  subscribe(context: WatchPartyChatContext, handler: (message: WatchPartyChatMessage) => void): string { return watchPartyEngagementService.subscribe(context, event => { if (event.eventType !== 'chat_message_received') return; const message = event.payload as unknown as WatchPartyChatMessage; if (!message || message.roomId !== context.roomId || message.roomSessionId !== context.roomSessionId) return; insert(context, {...message, deliveryStatus: 'sent'}); handler({...message, deliveryStatus: 'sent'}); }); }
  unsubscribe(subscriptionId: string): void { watchPartyEngagementService.unsubscribe(subscriptionId); }
  clear(context: WatchPartyChatContext): void { history.delete(key(context)); timestamps.delete(key(context)); }
}
export const watchPartyChatService = new WatchPartyChatService();
