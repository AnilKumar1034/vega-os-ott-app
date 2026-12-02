import {WATCH_PARTY_REACTIONS} from '../src/features/watchParty/engagement/reactions/constants/watchPartyReaction.constants';
import {WatchPartyReactionAnimationManager} from '../src/features/watchParty/engagement/reactions/services/watchPartyReactionAnimationManager';
import {validateReaction, validateReactionType} from '../src/features/watchParty/engagement/reactions/utils/watchPartyReactionValidation';
import {WatchPartyReaction} from '../src/features/watchParty/engagement/reactions/types/watchPartyReaction.types';

const reaction = (overrides: Partial<WatchPartyReaction> = {}): WatchPartyReaction => ({
  reactionId: 'reaction-1', clientReactionId: 'client-1', roomId: 'room-1', roomSessionId: 'session_room-1', participantId: 'participant-1',
  reactionType: 'LOVE', reactionValue: '❤️', createdAt: new Date().toISOString(), correlationId: 'correlation-1', deliveryStatus: 'sent', ...overrides,
});

describe('Watch Party reactions', () => {
  it('exposes the approved fixed reaction set and validates its payload', () => {
    expect(WATCH_PARTY_REACTIONS).toHaveLength(7);
    expect(validateReactionType('LOVE')).toBe(true);
    expect(validateReactionType('NOT_AN_EMOJI')).toBe(false);
    expect(validateReaction(reaction())).toBeNull();
    expect(validateReaction(reaction({reactionValue: 'x'}))).toMatch(/unsupported/i);
    expect(validateReaction(reaction({roomId: ''}))).toMatch(/room context/i);
  });

  it('bounds animations, deduplicates logical reactions, and resets safely', () => {
    const manager = new WatchPartyReactionAnimationManager();
    const first = manager.add(reaction(), 2);
    expect(first).toBeTruthy();
    expect(manager.add(reaction(), 2)).toBeNull();
    expect(manager.add(reaction({reactionId: 'reaction-2', clientReactionId: 'client-2'}), 2)).toBeTruthy();
    expect(manager.add(reaction({reactionId: 'reaction-3', clientReactionId: 'client-3'}), 2)).toBeNull();
    manager.remove(first!.id);
    expect(manager.list()).toHaveLength(1);
    manager.reset();
    expect(manager.list()).toHaveLength(0);
  });
});
