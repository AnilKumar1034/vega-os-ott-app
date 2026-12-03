/**
 * Watch Party Interactive Polls & Voting Tests (Day 5)
 */

import React from 'react';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {WatchPartyEngagementContext} from '../src/features/watchParty/engagement/types/watchPartyEngagement.types';
import {watchPartyEngagementService} from '../src/features/watchParty/engagement/services/watchPartyEngagementService';
import {watchPartyApi} from '../src/features/watchParty/services/watchPartyApi';
import {watchPartyPollService} from '../src/features/watchParty/engagement/polls/services/watchPartyPollService';
import {calculatePollResults} from '../src/features/watchParty/engagement/polls/services/watchPartyPollResultsService';
import {
  canTransitionPollStatus,
  validatePollCreateInput,
} from '../src/features/watchParty/engagement/polls/utils/watchPartyPollValidation';
import {mapEngagementEventToActivity} from '../src/features/watchParty/engagement/activity/services/watchPartyActivityAggregator';
import {WatchPartyPollPanel} from '../src/features/watchParty/engagement/polls/components/WatchPartyPollPanel';
import {WATCH_PARTY_POLL_TEST_IDS} from '../src/features/watchParty/engagement/polls/constants/watchPartyPoll.constants';
import {WatchPartyRoom} from '../src/features/watchParty/types/watchParty.types';

const makeRoom = (roomId = 'room_poll_1'): WatchPartyRoom => ({
  id: roomId,
  roomCode: 'POLL12',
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
  roomId: 'room_poll_1',
  roomSessionId: 'session_room_poll_1',
  participantId: 'host_1',
  participantRole: 'host',
  activeProfileId: 'profile_host',
  isAuthenticated: true,
};

const guest1Ctx: WatchPartyEngagementContext = {
  roomId: 'room_poll_1',
  roomSessionId: 'session_room_poll_1',
  participantId: 'guest_1',
  participantRole: 'participant',
  activeProfileId: 'profile_guest_1',
  isAuthenticated: true,
};

const guest2Ctx: WatchPartyEngagementContext = {
  roomId: 'room_poll_1',
  roomSessionId: 'session_room_poll_1',
  participantId: 'guest_2',
  participantRole: 'participant',
  activeProfileId: 'profile_guest_2',
  isAuthenticated: true,
};

describe('Watch Party Polls (Day 5)', () => {
  beforeEach(async () => {
    watchPartyPollService.resetForTests();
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
    watchPartyPollService.cleanupSession(hostCtx.roomId, hostCtx.roomSessionId);
  });

  it('validates poll questions, options, and lifecycle transitions', () => {
    expect(validatePollCreateInput({question: '  ', options: [{optionText: 'A'}, {optionText: 'B'}]}, 4)).toBeTruthy();
    expect(validatePollCreateInput({question: 'Best scene?', options: [{optionText: 'A'}, {optionText: 'a'}]}, 4)).toBeTruthy();
    expect(validatePollCreateInput({question: 'Best scene?', options: [{optionText: 'Intro'}, {optionText: 'Finale'}]}, 4)).toBeNull();

    expect(canTransitionPollStatus('DRAFT', 'ACTIVE')).toBe(true);
    expect(canTransitionPollStatus('ACTIVE', 'CLOSED')).toBe(true);
    expect(canTransitionPollStatus('CLOSED', 'ACTIVE')).toBe(false);
    expect(canTransitionPollStatus('EXPIRED', 'ACTIVE')).toBe(false);
    expect(canTransitionPollStatus('CANCELED', 'ACTIVE')).toBe(false);
  });

  it('allows host to create and publish poll, rejects unauthorized participant', async () => {
    const denied = await watchPartyPollService.createPoll(guest1Ctx, {
      question: 'Who wins?',
      options: [{optionText: 'Hero'}, {optionText: 'Villain'}],
    });
    expect(denied.success).toBe(false);
    expect(denied.errorCode).toBe('POLL_PERMISSION_DENIED');

    const created = await watchPartyPollService.createPoll(hostCtx, {
      clientPollId: 'client_1',
      question: 'Who wins?',
      options: [{optionText: 'Hero'}, {optionText: 'Villain'}],
    });
    expect(created.success).toBe(true);
    expect(created.data?.pollStatus).toBe('DRAFT');

    const published = await watchPartyPollService.publishPoll(hostCtx, created.data!.pollId);
    expect(published.success).toBe(true);
    expect(published.data?.pollStatus).toBe('ACTIVE');
  });

  it('enforces one vote per participant, idempotent retries, and calculates results with ties', async () => {
    const created = await watchPartyPollService.createPoll(hostCtx, {
      question: 'Favorite character?',
      options: [{optionText: 'Alice'}, {optionText: 'Bob'}],
    });
    const poll = (await watchPartyPollService.publishPoll(hostCtx, created.data!.pollId)).data!;

    const v1 = await watchPartyPollService.submitPollVote(
      guest1Ctx,
      poll.pollId,
      poll.options[0].optionId,
      'cv_1',
    );
    expect(v1.success).toBe(true);

    // Idempotent retry with same clientVoteId
    const v1Retry = await watchPartyPollService.submitPollVote(
      guest1Ctx,
      poll.pollId,
      poll.options[0].optionId,
      'cv_1',
    );
    expect(v1Retry.success).toBe(true);
    expect(v1Retry.data?.voteId).toBe(v1.data?.voteId);

    // Duplicate vote without clientVoteId rejected when allowVoteChanges is false
    const dup = await watchPartyPollService.submitPollVote(
      guest1Ctx,
      poll.pollId,
      poll.options[1].optionId,
    );
    expect(dup.success).toBe(false);
    expect(dup.errorCode).toBe('POLL_DUPLICATE_VOTE');

    // Second participant votes for Bob -> tie
    const v2 = await watchPartyPollService.submitPollVote(
      guest2Ctx,
      poll.pollId,
      poll.options[1].optionId,
    );
    expect(v2.success).toBe(true);

    await watchPartyPollService.closePoll(hostCtx, poll.pollId);
    const resultsRes = watchPartyPollService.getPollResults(guest1Ctx, poll.pollId);
    expect(resultsRes.success).toBe(true);
    expect(resultsRes.data?.totalVoteCount).toBe(2);
    expect(resultsRes.data?.isTie).toBe(true);
    expect(resultsRes.data?.options[0].percentage).toBe(50);
    expect(resultsRes.data?.options[1].percentage).toBe(50);
  });

  it('handles zero-vote results cleanly without division by zero', async () => {
    const created = await watchPartyPollService.createPoll(hostCtx, {
      question: 'Next movie?',
      options: [{optionText: 'Action'}, {optionText: 'Comedy'}],
    });
    const poll = (await watchPartyPollService.publishPoll(hostCtx, created.data!.pollId)).data!;
    const results = calculatePollResults(poll, []);
    expect(results.totalVoteCount).toBe(0);
    expect(results.isTie).toBe(false);
    expect(results.winningOptionIds).toEqual([]);
    expect(results.options[0].percentage).toBe(0);
  });

  it('projects poll_published and poll_closed events into Activity Feed', () => {
    const entry = mapEngagementEventToActivity({
      eventId: 'evt_poll_1',
      eventType: 'poll_published',
      feature: 'polls',
      roomId: hostCtx.roomId,
      roomSessionId: hostCtx.roomSessionId,
      participantId: hostCtx.participantId,
      eventTimestamp: new Date().toISOString(),
      correlationId: 'corr_1',
      schemaVersion: 1,
      source: 'mock',
      payload: {
        pollId: 'poll_1',
        roomId: hostCtx.roomId,
        roomSessionId: hostCtx.roomSessionId,
        createdByParticipantId: hostCtx.participantId,
        question: 'Best scene?',
        pollStatus: 'ACTIVE',
        totalVoteCount: 0,
      },
    });
    expect(entry).not.toBeNull();
    expect(entry?.activityType).toBe('POLL_PUBLISHED');
  });

  it('renders WatchPartyPollPanel for host and allows creating a poll', async () => {
    const {getByTestId} = render(<WatchPartyPollPanel context={hostCtx} />);
    fireEvent.press(getByTestId(WATCH_PARTY_POLL_TEST_IDS.createButton));
    expect(getByTestId(WATCH_PARTY_POLL_TEST_IDS.createForm)).toBeTruthy();
    fireEvent.changeText(getByTestId(WATCH_PARTY_POLL_TEST_IDS.questionInput), 'Best actor?');
    fireEvent.changeText(getByTestId(`${WATCH_PARTY_POLL_TEST_IDS.optionInputPrefix}0`), 'Actor A');
    fireEvent.changeText(getByTestId(`${WATCH_PARTY_POLL_TEST_IDS.optionInputPrefix}1`), 'Actor B');
    fireEvent.press(getByTestId(WATCH_PARTY_POLL_TEST_IDS.publishButton));
  });
});
