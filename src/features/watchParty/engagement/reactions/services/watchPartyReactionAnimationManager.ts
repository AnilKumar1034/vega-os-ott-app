import {WATCH_PARTY_REACTION_LIMITS} from '../constants/watchPartyReaction.constants';
import {WatchPartyReaction, WatchPartyReactionAnimation} from '../types/watchPartyReaction.types';

/** Bounded, deterministic render state. New reactions are dropped at capacity. */
export class WatchPartyReactionAnimationManager {
  private active: WatchPartyReactionAnimation[] = [];
  private seen = new Map<string, number>();
  add(reaction: WatchPartyReaction, maximumActive: number): WatchPartyReactionAnimation | null {
    const now = Date.now(); const key = `${reaction.roomId}:${reaction.roomSessionId}:${reaction.clientReactionId}`;
    if (this.seen.has(key) || this.active.length >= Math.min(maximumActive, WATCH_PARTY_REACTION_LIMITS.maximumPendingAnimations)) return null;
    this.seen.set(key, now);
    while (this.seen.size > 100) this.seen.delete(this.seen.keys().next().value as string);
    const animation = {id: `reaction-animation-${reaction.reactionId}`, reaction, lane: this.active.length % 3};
    this.active = [...this.active, animation]; return animation;
  }
  remove(id: string): void { this.active = this.active.filter(item => item.id !== id); }
  list(): WatchPartyReactionAnimation[] { return [...this.active]; }
  reset(): void { this.active = []; this.seen.clear(); }
}
