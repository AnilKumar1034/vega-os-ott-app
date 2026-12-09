/**
 * Watch Party Firebase Foundation Tests (Firebase Day 1)
 */

import {
  assertValidFirestoreId,
  WATCH_PARTY_FIRESTORE_PATHS,
} from '../src/features/watchParty/engagement/shared/types/watchPartyEngagement.firestore.types';
import {
  deserializeFirestorePoll,
  deserializeFirestorePollVote,
  deserializeFirestoreTriviaAnswer,
  deserializeFirestoreTriviaQuestion,
  deserializeFirestoreTriviaScore,
  deserializeFirestoreTriviaSession,
  serializePollToFirestore,
  toIsoString,
} from '../src/features/watchParty/engagement/shared/serializers/watchPartyFirestoreSerializers';
import {FirebaseWatchPartyPollRepository} from '../src/features/watchParty/engagement/polls/services/firebaseWatchPartyPollRepository';
import {FirebaseWatchPartyTriviaRepository} from '../src/features/watchParty/engagement/trivia/services/firebaseWatchPartyTriviaRepository';
import * as firestore from 'firebase/firestore';

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db, ...segments) => ({path: segments.join('/')})),
  collection: jest.fn((_db, path) => ({path})),
  query: jest.fn((colRef, ..._rest) => colRef),
  orderBy: jest.fn(),
  limit: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  getFirestore: jest.fn(() => ({})),
}));

describe('Watch Party Firebase Foundation (Day 1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('constructs room-scoped Firestore paths and validates IDs', () => {
    expect(WATCH_PARTY_FIRESTORE_PATHS.poll('r1', 'p1')).toBe('watchPartyRooms/r1/polls/p1');
    expect(WATCH_PARTY_FIRESTORE_PATHS.pollVote('r1', 'p1', 'u1')).toBe(
      'watchPartyRooms/r1/polls/p1/votes/u1',
    );
    expect(WATCH_PARTY_FIRESTORE_PATHS.triviaQuestions('r1', 's1')).toBe(
      'watchPartyRooms/r1/triviaSessions/s1/questions',
    );

    expect(() => assertValidFirestoreId('', 'roomId')).toThrow();
    expect(() => assertValidFirestoreId('room/1', 'roomId')).toThrow();
    expect(() => assertValidFirestoreId('room_1', 'roomId')).not.toThrow();
  });

  it('converts Firestore timestamps, strings, and Date-like objects to ISO strings', () => {
    expect(toIsoString(undefined)).toBeUndefined();
    expect(toIsoString('2026-12-09T00:00:00.000Z')).toBe('2026-12-09T00:00:00.000Z');
    expect(toIsoString({seconds: 1700000000, nanoseconds: 0})).toBe(
      new Date(1700000000 * 1000).toISOString(),
    );
    expect(
      toIsoString({toDate: () => new Date('2026-12-09T10:00:00.000Z')} as any),
    ).toBe('2026-12-09T10:00:00.000Z');
  });

  it('serializes and deserializes Poll and PollVote models', () => {
    const poll = deserializeFirestorePoll({
      pollId: 'p1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      createdByParticipantId: 'host_1',
      createdByRole: 'host',
      question: 'Best movie?',
      options: [
        {optionId: 'o1', optionText: 'A', displayOrder: 0},
        {optionId: 'o2', optionText: 'B', displayOrder: 1},
      ],
      pollStatus: 'ACTIVE',
      createdAt: {seconds: 1700000000, nanoseconds: 0},
      updatedAt: {seconds: 1700000000, nanoseconds: 0},
      totalVoteCount: 3,
      resultsVisibility: 'AFTER_CLOSE',
      votePolicy: 'SINGLE_VOTE',
      correlationId: 'c1',
      schemaVersion: 1,
    });
    expect(poll.pollId).toBe('p1');
    expect(poll.totalVoteCount).toBe(3);

    const serialized = serializePollToFirestore(poll);
    expect(serialized.pollId).toBe('p1');
    expect(serialized.publishedAt).toBeNull();

    const vote = deserializeFirestorePollVote({
      voteId: 'v1',
      pollId: 'p1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      participantId: 'guest_1',
      selectedOptionId: 'o1',
      submittedAt: '2026-12-09T00:00:00.000Z',
      correlationId: 'c2',
      voteStatus: 'accepted',
    });
    expect(vote.optionId).toBe('o1');
  });

  it('deserializes Trivia models without exposing correctOptionId', () => {
    const session = deserializeFirestoreTriviaSession({
      triviaSessionId: 's1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      createdByParticipantId: 'host_1',
      sessionStatus: 'ACTIVE',
      sessionTitle: 'Movie Trivia',
      category: 'ACTORS',
      questionCount: 5,
      currentQuestionIndex: 0,
      questionDurationSeconds: 20,
      scoringConfiguration: {
        defaultPointsPerQuestion: 100,
        allowAnswerChanges: false,
        showCorrectAnswerAfterQuestion: true,
        showLeaderboardAfterEachQuestion: true,
        showFinalLeaderboard: true,
        allowLateJoin: true,
      },
      createdAt: '2026-12-09T00:00:00.000Z',
      updatedAt: '2026-12-09T00:00:00.000Z',
      correlationId: 'c3',
      schemaVersion: 1,
    });
    expect(session.triviaSessionId).toBe('s1');

    const question = deserializeFirestoreTriviaQuestion({
      questionId: 'q1',
      triviaSessionId: 's1',
      roomId: 'r1',
      questionText: 'Who directed Inception?',
      questionType: 'multiple_choice',
      options: [{optionId: 'o1', optionText: 'Nolan', displayOrder: 0}],
      category: 'DIRECTORS',
      difficulty: 'easy',
      displayOrder: 0,
      points: 100,
      timeLimitSeconds: 20,
      questionStatus: 'ANSWERING',
      createdAt: '2026-12-09T00:00:00.000Z',
    });
    expect((question as any).correctOptionId).toBeUndefined();

    const answer = deserializeFirestoreTriviaAnswer({
      answerId: 'a1',
      triviaSessionId: 's1',
      questionId: 'q1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      participantId: 'guest_1',
      selectedOptionId: 'o1',
      submittedAt: '2026-12-09T00:00:00.000Z',
      responseStatus: 'accepted',
      correlationId: 'c4',
    });
    expect(answer.selectedOptionId).toBe('o1');

    const score = deserializeFirestoreTriviaScore({
      triviaSessionId: 's1',
      participantId: 'guest_1',
      displayName: 'Guest 1',
      totalPoints: 100,
      correctAnswers: 1,
      incorrectAnswers: 0,
      unansweredQuestions: 0,
      totalAnsweredQuestions: 1,
      accuracyPercentage: 100,
      rank: 1,
      updatedAt: '2026-12-09T00:00:00.000Z',
    });
    expect(score.totalPoints).toBe(100);
  });

  it('handles null documents and invalid IDs in Poll and Trivia repositories', async () => {
    const pollRepo = new FirebaseWatchPartyPollRepository(() => ({} as any));
    const triviaRepo = new FirebaseWatchPartyTriviaRepository(() => ({} as any));

    (firestore.getDoc as jest.Mock).mockResolvedValue({exists: () => false});

    expect(await pollRepo.getPoll('r1', 'p1')).toBeNull();
    expect(await triviaRepo.getSession('r1', 's1')).toBeNull();
    await expect(pollRepo.getPoll('bad/id', 'p1')).rejects.toThrow();
    await expect(triviaRepo.getSession('r1', '')).rejects.toThrow();
  });
});
