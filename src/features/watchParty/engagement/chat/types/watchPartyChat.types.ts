import {WatchPartyEngagementContext, WatchPartyEngagementResult} from '../../types/watchPartyEngagement.types';

export type WatchPartyChatDeliveryStatus = 'sending' | 'sent' | 'failed';
export interface WatchPartyChatMessage {
  messageId: string; clientMessageId: string; roomId: string; roomSessionId: string;
  participantId: string; displayName: string; avatarUrl?: string; messageText: string;
  messageType: 'text' | 'system'; createdAt: string; deliveryStatus: WatchPartyChatDeliveryStatus;
  correlationId: string;
}
export interface WatchPartyChatHistoryPage {messages: WatchPartyChatMessage[]; nextCursor?: string;}
export type WatchPartyChatResult<T> = WatchPartyEngagementResult<T>;
export type WatchPartyChatContext = WatchPartyEngagementContext;
