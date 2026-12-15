/**
 * Watch Party Firebase Recovery & Lifecycle Tests (Firebase Day 5)
 */

import {engagementSubscriptionManager} from '../src/features/watchParty/engagement/recovery/services/engagementSubscriptionManager';
import {EngagementRecoveryService} from '../src/features/watchParty/engagement/recovery/services/engagementRecoveryService';
import {
  classifyFirebaseRecoveryError,
  computeBackoffDelayMs,
  isNewerTimestamp,
} from '../src/features/watchParty/engagement/recovery/utils/recoveryRetry';
import {WatchPartyEngagementContext} from '../src/features/watchParty/engagement/types/watchPartyEngagement.types';

const ctx: WatchPartyEngagementContext = {
  roomId: 'room_rec_1',
  roomSessionId: 'session_room_rec_1',
  participantId: 'guest_1',
  participantRole: 'participant',
  activeProfileId: 'prof_1',
  isAuthenticated: true,
};

describe('Watch Party Firebase Recovery & Lifecycle (Day 5)', () => {
  beforeEach(() => {
    engagementSubscriptionManager.cleanupAll();
  });

  it('classifies transient vs permanent errors and computes bounded backoff', () => {
    expect(classifyFirebaseRecoveryError({code: 'unavailable'})).toBe('transient');
    expect(classifyFirebaseRecoveryError({code: 'functions/permission-denied'})).toBe('permanent');
    expect(classifyFirebaseRecoveryError({code: 'firestore/unauthenticated'})).toBe('permanent');

    expect(computeBackoffDelayMs(0, 500, 8000)).toBe(500);
    expect(computeBackoffDelayMs(2, 500, 8000)).toBe(2000);
    expect(computeBackoffDelayMs(10, 500, 8000)).toBe(8000);

    expect(isNewerTimestamp('2026-12-10T10:00:01.000Z', '2026-12-10T10:00:00.000Z')).toBe(true);
    expect(isNewerTimestamp('2026-12-10T09:59:59.000Z', '2026-12-10T10:00:00.000Z')).toBe(false);
  });

  it('prevents duplicate listeners and cleans up idempotently', () => {
    const unsub1 = jest.fn();
    const unsub2 = jest.fn();

    expect(
      engagementSubscriptionManager.register('r1', 's1', 'polls', () => unsub1),
    ).toBe(true);
    expect(
      engagementSubscriptionManager.register('r1', 's1', 'polls', () => unsub2),
    ).toBe(false);
    expect(engagementSubscriptionManager.getActiveCount()).toBe(1);

    engagementSubscriptionManager.cleanupSession('r1', 's1');
    expect(unsub1).toHaveBeenCalledTimes(1);
    expect(unsub2).not.toHaveBeenCalled();
    expect(engagementSubscriptionManager.getActiveCount()).toBe(0);

    // Idempotent second cleanup
    engagementSubscriptionManager.cleanupSession('r1', 's1');
    expect(unsub1).toHaveBeenCalledTimes(1);
  });

  it('restores Poll and Trivia state and reconciles pending votes/answers', async () => {
    const mockPollRepo: any = {
      getPolls: jest.fn().mockResolvedValue([
        {pollId: 'p1', pollStatus: 'ACTIVE', options: []},
      ]),
      getParticipantVote: jest.fn().mockResolvedValue({
        voteId: 'v1',
        pollId: 'p1',
        participantId: 'guest_1',
        optionId: 'o1',
      }),
    };
    const mockTriviaRepo: any = {
      getSessions: jest.fn().mockResolvedValue([
        {triviaSessionId: 'ts1', currentQuestionIndex: 0, sessionStatus: 'ACTIVE'},
      ]),
      getQuestions: jest.fn().mockResolvedValue([
        {questionId: 'q1', questionText: 'Q1'},
      ]),
      getScores: jest.fn().mockResolvedValue([]),
      getParticipantAnswer: jest.fn().mockResolvedValue({
        answerId: 'a1',
        questionId: 'q1',
        participantId: 'guest_1',
        selectedOptionId: 'o1',
      }),
    };

    const recovery = new EngagementRecoveryService(mockPollRepo, mockTriviaRepo);
    const restored = await recovery.restoreRoomEngagementState(ctx);

    expect(restored.polls).toHaveLength(1);
    expect(restored.participantVotes.p1?.voteId).toBe('v1');
    expect(restored.triviaSession?.triviaSessionId).toBe('ts1');
    expect(restored.participantAnswers.q1?.answerId).toBe('a1');

    const reconciledVote = await recovery.reconcilePendingPollVote(
      {
        operationId: 'op_1',
        operationType: 'poll_vote',
        roomId: ctx.roomId,
        roomSessionId: ctx.roomSessionId,
        participantId: ctx.participantId,
        targetId: 'p1',
        status: 'pending',
        attempts: 1,
        createdAt: new Date().toISOString(),
      },
      'p1',
    );
    expect(reconciledVote.status).toBe('confirmed');
  });

  it('rejects restoration after room/profile invalidation', async () => {
    const recovery = new EngagementRecoveryService({} as any, {} as any);
    recovery.invalidateContext(ctx.roomId, ctx.roomSessionId);
    await expect(recovery.restoreRoomEngagementState(ctx)).rejects.toThrow(
      'Room session has been invalidated.',
    );
  });
});
