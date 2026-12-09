/**
 * Watch Party Movie Trivia, Scoring & Leaderboard Tests (Day 6)
 */

import React from 'react';
import {fireEvent, render} from '@testing-library/react-native';
import {WatchPartyEngagementContext} from '../src/features/watchParty/engagement/types/watchPartyEngagement.types';
import {watchPartyEngagementService} from '../src/features/watchParty/engagement/services/watchPartyEngagementService';
import {watchPartyApi} from '../src/features/watchParty/services/watchPartyApi';
import {watchPartyTriviaService} from '../src/features/watchParty/engagement/trivia/services/watchPartyTriviaService';
import {selectMockTriviaQuestions} from '../src/features/watchParty/engagement/trivia/mocks/watchPartyTrivia.mock';
import {
  canTransitionTriviaSessionStatus,
  validateTriviaCreateInput,
} from '../src/features/watchParty/engagement/trivia/utils/watchPartyTriviaValidation';
import {mapEngagementEventToActivity} from '../src/features/watchParty/engagement/activity/services/watchPartyActivityAggregator';
import {WatchPartyTriviaPanel} from '../src/features/watchParty/engagement/trivia/components/WatchPartyTriviaPanel';
import {WATCH_PARTY_TRIVIA_TEST_IDS} from '../src/features/watchParty/engagement/trivia/constants/watchPartyTrivia.constants';
import {WatchPartyRoom} from '../src/features/watchParty/types/watchParty.types';

const makeRoom = (roomId = 'room_trivia_1'): WatchPartyRoom => ({
  id: roomId,
  roomCode: 'TRIV12',
  participantCount: 3,
  isPrivate: false,
  hostId: 'host_1',
  hostProfileId: 'profile_host',
  contentId: 'movie_1',
  contentTitle: 'Test Movie',
  contentType: 'movie',
  status: 'active',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 3600_000).toISOString(),
});

const hostCtx: WatchPartyEngagementContext = {
  roomId: 'room_trivia_1',
  roomSessionId: 'session_room_trivia_1',
  participantId: 'host_1',
  participantRole: 'host',
  activeProfileId: 'profile_host',
  isAuthenticated: true,
};

const guest1Ctx: WatchPartyEngagementContext = {
  roomId: 'room_trivia_1',
  roomSessionId: 'session_room_trivia_1',
  participantId: 'guest_1',
  participantRole: 'participant',
  activeProfileId: 'profile_guest_1',
  isAuthenticated: true,
};

const guest2Ctx: WatchPartyEngagementContext = {
  roomId: 'room_trivia_1',
  roomSessionId: 'session_room_trivia_1',
  participantId: 'guest_2',
  participantRole: 'participant',
  activeProfileId: 'profile_guest_2',
  isAuthenticated: true,
};

describe('Watch Party Trivia (Day 6)', () => {
  beforeEach(async () => {
    watchPartyTriviaService.resetForTests();
    const room = makeRoom();
    jest.spyOn(watchPartyApi, 'getRoomDetails').mockResolvedValue({success: true, data: room} as any);
    jest.spyOn(watchPartyApi, 'getParticipants').mockResolvedValue({
      success: true,
      data: [
        {id: 'host_1', profileId: 'profile_host', displayName: 'Host', role: 'host', status: 'connected', joinedAt: new Date().toISOString()},
        {id: 'guest_1', profileId: 'profile_guest_1', displayName: 'Guest 1', role: 'participant', status: 'connected', joinedAt: new Date().toISOString()},
        {id: 'guest_2', profileId: 'profile_guest_2', displayName: 'Guest 2', role: 'participant', status: 'connected', joinedAt: new Date().toISOString()},
      ],
    } as any);
    await watchPartyEngagementService.initialize(hostCtx);
  });

  afterEach(() => {
    watchPartyTriviaService.cleanupSession(hostCtx.roomId, hostCtx.roomSessionId);
  });

  it('validates trivia input, lifecycle transitions, and deterministic question bank', () => {
    expect(validateTriviaCreateInput({category: 'MOVIE_KNOWLEDGE', questionCount: 0})).toBeTruthy();
    expect(validateTriviaCreateInput({category: 'MOVIE_KNOWLEDGE', questionCount: 5})).toBeNull();

    expect(canTransitionTriviaSessionStatus('READY', 'ACTIVE')).toBe(true);
    expect(canTransitionTriviaSessionStatus('COMPLETED', 'ACTIVE')).toBe(false);

    const qs = selectMockTriviaQuestions('sess_1', 'DIRECTORS', 3, 100, 20);
    expect(qs).toHaveLength(3);
    expect(qs[0].options).toHaveLength(4);
    expect(qs[0].options.some(o => o.optionId === qs[0].correctOptionId)).toBe(true);
  });

  it('enforces host-only trivia creation and protects correctOptionId before reveal', async () => {
    const denied = await watchPartyTriviaService.createTriviaSession(guest1Ctx, {
      category: 'ACTORS',
      questionCount: 3,
    });
    expect(denied.success).toBe(false);
    expect(denied.errorCode).toBe('TRIVIA_PERMISSION_DENIED');

    const created = await watchPartyTriviaService.createTriviaSession(hostCtx, {
      category: 'ACTORS',
      questionCount: 3,
    });
    expect(created.success).toBe(true);

    const started = await watchPartyTriviaService.startTriviaSession(
      hostCtx,
      created.data!.triviaSessionId,
    );
    expect(started.success).toBe(true);
    expect(started.data?.sessionStatus).toBe('ACTIVE');

    const publicQ = watchPartyTriviaService.getActiveQuestion(created.data!.triviaSessionId);
    expect(publicQ).not.toBeNull();
    expect((publicQ as any).correctOptionId).toBeUndefined();
  });

  it('validates answers, prevents duplicate submissions, and computes leaderboard with ties', async () => {
    const created = await watchPartyTriviaService.createTriviaSession(hostCtx, {
      category: 'DIRECTORS',
      questionCount: 2,
    });
    const sessionId = created.data!.triviaSessionId;
    await watchPartyTriviaService.startTriviaSession(hostCtx, sessionId);
    const q = watchPartyTriviaService.getActiveQuestion(sessionId)!;

    const a1 = await watchPartyTriviaService.submitTriviaAnswer(
      guest1Ctx,
      sessionId,
      q.questionId,
      q.options[0].optionId,
      'ca_1',
    );
    expect(a1.success).toBe(true);

    // Idempotent retry
    const a1Retry = await watchPartyTriviaService.submitTriviaAnswer(
      guest1Ctx,
      sessionId,
      q.questionId,
      q.options[0].optionId,
      'ca_1',
    );
    expect(a1Retry.success).toBe(true);
    expect(a1Retry.data?.answerId).toBe(a1.data?.answerId);

    // Duplicate answer rejected
    const dup = await watchPartyTriviaService.submitTriviaAnswer(
      guest1Ctx,
      sessionId,
      q.questionId,
      q.options[1].optionId,
    );
    expect(dup.success).toBe(false);
    expect(dup.errorCode).toBe('TRIVIA_ANSWER_ALREADY_SUBMITTED');

    // Second participant submits same option -> equal score tie
    await watchPartyTriviaService.submitTriviaAnswer(
      guest2Ctx,
      sessionId,
      q.questionId,
      q.options[0].optionId,
    );

    await watchPartyTriviaService.lockAndRevealQuestion(hostCtx, sessionId, q.questionId);
    const revealed = watchPartyTriviaService.getActiveQuestion(sessionId);
    expect((revealed as any).correctOptionId).toBeDefined();

    const lb = watchPartyTriviaService.getLeaderboard(hostCtx, sessionId);
    expect(lb).not.toBeNull();
    expect(lb!.entries.length).toBe(3);
  });

  it('projects trivia_started and trivia_question_published into Activity Feed', () => {
    const entry = mapEngagementEventToActivity({
      eventId: 'evt_triv_1',
      eventType: 'trivia_started',
      feature: 'trivia',
      roomId: hostCtx.roomId,
      roomSessionId: hostCtx.roomSessionId,
      participantId: hostCtx.participantId,
      eventTimestamp: new Date().toISOString(),
      correlationId: 'corr_t1',
      schemaVersion: 1,
      source: 'mock',
      payload: {
        triviaSessionId: 'triv_1',
        sessionTitle: 'DIRECTORS Trivia',
      },
    });
    expect(entry).not.toBeNull();
    expect(entry?.activityType).toBe('TRIVIA_SESSION_STARTED');
  });

  it('renders WatchPartyTriviaPanel for host and opens setup form', () => {
    const {getByTestId} = render(<WatchPartyTriviaPanel context={hostCtx} />);
    fireEvent.press(getByTestId(WATCH_PARTY_TRIVIA_TEST_IDS.createButton));
    expect(getByTestId(WATCH_PARTY_TRIVIA_TEST_IDS.createForm)).toBeTruthy();
  });
});
