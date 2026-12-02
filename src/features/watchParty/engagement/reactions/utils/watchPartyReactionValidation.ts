import {WATCH_PARTY_REACTIONS} from '../constants/watchPartyReaction.constants';
import {WatchPartyReaction, WatchPartyReactionType} from '../types/watchPartyReaction.types';

export const reactionForType = (type: unknown) => WATCH_PARTY_REACTIONS.find(item => item.type === type);
export const validateReactionType = (type: unknown): type is WatchPartyReactionType => Boolean(reactionForType(type));
export const validateReaction = (reaction: Partial<WatchPartyReaction> | null | undefined): string | null => {
  if (!reaction?.reactionId?.trim() || !reaction.clientReactionId?.trim()) return 'Reaction identity is required.';
  if (!reaction.roomId?.trim() || !reaction.roomSessionId?.trim() || !reaction.participantId?.trim()) return 'Reaction room context is required.';
  const definition = reactionForType(reaction.reactionType);
  if (!definition || reaction.reactionValue !== definition.value) return 'Reaction is unsupported.';
  if (!reaction.createdAt || Number.isNaN(Date.parse(reaction.createdAt))) return 'Reaction timestamp is invalid.';
  if (!reaction.correlationId?.trim()) return 'Reaction correlation is required.';
  return null;
};
