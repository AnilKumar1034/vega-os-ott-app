/**
 * Watch Party Firebase Real-Time Poll Tests (Firebase Day 2)
 */

import * as firestore from 'firebase/firestore';
import {FirebaseWatchPartyPollRepository} from '../src/features/watchParty/engagement/polls/services/firebaseWatchPartyPollRepository';
import {WatchPartyPoll} from '../src/features/watchParty/engagement/polls/types/watchPartyPoll.types';

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db, ...segments) => ({path: segments.join('/')})),
  collection: jest.fn((_db, path) => ({path})),
  query: jest.fn((colRef, ..._rest) => colRef),
  orderBy: jest.fn(),
  limit: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  serverTimestamp: jest.fn(() => ({_serverTimestamp: true})),
  getFirestore: jest.fn(() => ({})),
}));

const makePoll = (): WatchPartyPoll => ({
  pollId: 'poll_1',
  roomId: 'room_1',
  roomSessionId: 'session_room_1',
  createdByParticipantId: 'host_1',
  createdByRole: 'host',
  question: 'Favorite character?',
  options: [
    {optionId: 'o1', optionText: 'Alice', displayOrder: 0},
    {optionId: 'o2', optionText: 'Bob', displayOrder: 1},
  ],
  pollStatus: 'DRAFT',
  createdAt: '2026-12-09T00:00:00.000Z',
  totalVoteCount: 0,
  resultsVisibility: 'AFTER_CLOSE',
  votePolicy: 'SINGLE_VOTE',
  correlationId: 'corr_1',
  schemaVersion: 1,
});

describe('FirebaseWatchPartyPollRepository (Day 2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('subscribes to room polls, parses snapshots, forwards errors, and cleans up', () => {
    const unsubMock = jest.fn();
    (firestore.onSnapshot as jest.Mock).mockImplementation((_q, onNext, onErr) => {
      onNext({
        docs: [{data: () => makePoll()}],
      });
      onErr(new Error('network error'));
      return unsubMock;
    });

    const repo = new FirebaseWatchPartyPollRepository(() => ({} as any));
    const onPolls = jest.fn();
    const onError = jest.fn();

    const unsub = repo.subscribeToRoomPolls('room_1', onPolls, onError);
    expect(onPolls).toHaveBeenCalledWith([expect.objectContaining({pollId: 'poll_1'})]);
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    unsub();
    expect(unsubMock).toHaveBeenCalled();
  });

  it('subscribes to a single poll and handles missing documents', () => {
    const unsubMock = jest.fn();
    (firestore.onSnapshot as jest.Mock).mockImplementation((_ref, onNext) => {
      onNext({exists: () => false});
      onNext({exists: () => true, data: () => makePoll()});
      return unsubMock;
    });

    const repo = new FirebaseWatchPartyPollRepository(() => ({} as any));
    const onPoll = jest.fn();

    const unsub = repo.subscribeToPoll('room_1', 'poll_1', onPoll);
    expect(onPoll).toHaveBeenNthCalledWith(1, null);
    expect(onPoll).toHaveBeenNthCalledWith(2, expect.objectContaining({pollId: 'poll_1'}));
    unsub();
    expect(unsubMock).toHaveBeenCalled();
  });

  it('creates draft, publishes, closes poll, and submits deterministic vote', async () => {
    const repo = new FirebaseWatchPartyPollRepository(() => ({} as any));
    const poll = makePoll();

    await repo.createPollDraft(poll);
    expect(firestore.setDoc).toHaveBeenCalledTimes(1);

    await repo.publishPoll('room_1', 'poll_1');
    expect(firestore.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({pollStatus: 'ACTIVE'}),
    );

    await repo.submitVote(
      {
        voteId: 'v1',
        pollId: 'poll_1',
        roomId: 'room_1',
        roomSessionId: 'session_room_1',
        participantId: 'guest_1',
        optionId: 'o1',
        submittedAt: '2026-12-09T00:00:00.000Z',
        correlationId: 'corr_v1',
        voteStatus: 'accepted',
      },
      'uid_1',
      'prof_1',
    );
    expect(firestore.doc).toHaveBeenCalledWith(
      expect.anything(),
      'watchPartyRooms/room_1/polls/poll_1/votes/guest_1',
    );

    await repo.closePoll('room_1', 'poll_1');
    expect(firestore.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({pollStatus: 'CLOSED'}),
    );
  });
});
