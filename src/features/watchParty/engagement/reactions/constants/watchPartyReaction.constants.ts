import {WatchPartyReactionDefinition} from '../types/watchPartyReaction.types';

export const WATCH_PARTY_REACTIONS: readonly WatchPartyReactionDefinition[] = [
  {type: 'LOVE', value: '❤️', label: 'Love'}, {type: 'LAUGH', value: '😂', label: 'Laugh'},
  {type: 'CLAP', value: '👏', label: 'Clap'}, {type: 'FIRE', value: '🔥', label: 'Fire'},
  {type: 'WOW', value: '😮', label: 'Wow'}, {type: 'LIKE', value: '👍', label: 'Like'},
  {type: 'CELEBRATE', value: '🎉', label: 'Celebrate'},
] as const;
export const WATCH_PARTY_REACTION_LIMITS = {
  animationDurationMs: 2600, maximumPendingAnimations: 8, duplicateWindowMs: 5000,
} as const;
