import {WatchPartyEngagementContext, WatchPartyEngagementResult} from '../../types/watchPartyEngagement.types';

export type WatchPartyReactionType = 'LOVE' | 'LAUGH' | 'CLAP' | 'FIRE' | 'WOW' | 'LIKE' | 'CELEBRATE';
export type WatchPartyReactionDeliveryStatus = 'sending' | 'sent' | 'failed';

export interface WatchPartyReactionDefinition { type: WatchPartyReactionType; value: string; label: string; }
export interface WatchPartyReaction {
  reactionId: string; clientReactionId: string; roomId: string; roomSessionId: string;
  participantId: string; reactionType: WatchPartyReactionType; reactionValue: string;
  createdAt: string; correlationId: string; playbackSessionId?: string; contentId?: string;
  playbackPositionMs?: number; deliveryStatus: WatchPartyReactionDeliveryStatus;
}
export interface WatchPartyReactionAnimation { id: string; reaction: WatchPartyReaction; lane: number; }
export type WatchPartyReactionContext = WatchPartyEngagementContext;
export type WatchPartyReactionResult<T> = WatchPartyEngagementResult<T>;
