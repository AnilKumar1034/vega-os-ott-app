/**
 * Watch Party Firebase Cloud Functions Client Integration Tests (Firebase Day 4)
 */

import * as functions from 'firebase/functions';
import {FirebaseWatchPartyPollRepository} from '../src/features/watchParty/engagement/polls/services/firebaseWatchPartyPollRepository';
import {FirebaseWatchPartyTriviaRepository} from '../src/features/watchParty/engagement/trivia/services/firebaseWatchPartyTriviaRepository';

const mockCallable = jest.fn().mockResolvedValue({data: {ok: true}});

jest.mock('firebase/functions', () => ({
  getFunctions: jest.fn(() => ({})),
  httpsCallable: jest.fn(() => mockCallable),
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db, ...segments) => ({path: segments.join('/')})),
  collection: jest.fn((_db, path) => ({path})),
  query: jest.fn((colRef, ..._rest) => colRef),
  orderBy: jest.fn(),
  limit: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  getFirestore: jest.fn(() => ({})),
}));

describe('Watch Party Cloud Functions Client Integration (Day 4)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('routes all Poll privileged writes through httpsCallable Cloud Functions', async () => {
    const repo = new FirebaseWatchPartyPollRepository(
      () => ({} as any),
      () => ({} as any),
    );

    await repo.createPollDraft({
      pollId: 'p1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      createdByParticipantId: 'host_1',
      createdByRole: 'host',
      question: 'Best scene?',
      options: [
        {optionId: 'o1', optionText: 'Intro', displayOrder: 0},
        {optionId: 'o2', optionText: 'Finale', displayOrder: 1},
      ],
      pollStatus: 'DRAFT',
      createdAt: '2026-12-09T00:00:00.000Z',
      totalVoteCount: 0,
      resultsVisibility: 'AFTER_CLOSE',
      votePolicy: 'SINGLE_VOTE',
      correlationId: 'c1',
      schemaVersion: 1,
    });
    expect(functions.httpsCallable).toHaveBeenCalledWith(expect.anything(), 'createPoll');

    await repo.publishPoll('r1', 'p1');
    expect(functions.httpsCallable).toHaveBeenCalledWith(expect.anything(), 'publishPoll');

    await repo.submitVote({
      voteId: 'v1',
      pollId: 'p1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      participantId: 'guest_1',
      optionId: 'o1',
      submittedAt: '2026-12-09T00:00:00.000Z',
      correlationId: 'cv1',
      voteStatus: 'accepted',
    });
    expect(functions.httpsCallable).toHaveBeenCalledWith(expect.anything(), 'submitPollVote');

    await repo.closePoll('r1', 'p1');
    expect(functions.httpsCallable).toHaveBeenCalledWith(expect.anything(), 'closePoll');
  });

  it('routes all Trivia privileged writes through httpsCallable Cloud Functions', async () => {
    const repo = new FirebaseWatchPartyTriviaRepository(
      () => ({} as any),
      () => ({} as any),
    );

    await repo.createSession({
      triviaSessionId: 's1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      createdByParticipantId: 'host_1',
      sessionStatus: 'READY',
      sessionTitle: 'Movie Trivia',
      category: 'DIRECTORS',
      questionCount: 2,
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
      correlationId: 'cs1',
      schemaVersion: 1,
    });
    expect(functions.httpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'createTriviaSession',
    );

    await repo.startSession('r1', 's1');
    expect(functions.httpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'startTriviaSession',
    );

    await repo.publishQuestion(
      'r1',
      's1',
      {
        questionId: 'q1',
        triviaSessionId: 's1',
        questionText: 'Who directed Inception?',
        questionType: 'multiple_choice',
        options: [{optionId: 'o1', optionText: 'Nolan', displayOrder: 0}],
        category: 'DIRECTORS',
        difficulty: 'easy',
        displayOrder: 0,
        points: 100,
        timeLimitSeconds: 20,
        questionStatus: 'DRAFT',
      },
      0,
    );
    expect(functions.httpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'publishTriviaQuestion',
    );

    await repo.submitAnswer({
      answerId: 'a1',
      triviaSessionId: 's1',
      questionId: 'q1',
      roomId: 'r1',
      roomSessionId: 'session_r1',
      participantId: 'guest_1',
      selectedOptionId: 'o1',
      submittedAt: '2026-12-09T00:00:00.000Z',
      responseStatus: 'accepted',
      correlationId: 'ca1',
    });
    expect(functions.httpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'submitTriviaAnswer',
    );

    await repo.lockQuestion('r1', 's1', 'q1');
    expect(functions.httpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'lockTriviaQuestion',
    );

    await repo.completeSession('r1', 's1');
    expect(functions.httpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'completeTriviaSession',
    );
  });
});
