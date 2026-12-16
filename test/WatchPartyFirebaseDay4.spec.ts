/**
 * Watch Party Firebase Cloud Functions Client Integration Tests (Firebase Day 4)
 */

import {FirebaseWatchPartyPollRepository} from '../src/features/watchParty/engagement/polls/services/firebaseWatchPartyPollRepository';
import {FirebaseWatchPartyTriviaRepository} from '../src/features/watchParty/engagement/trivia/services/firebaseWatchPartyTriviaRepository';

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
  it('routes all Poll privileged writes through authenticated Cloud Function caller', async () => {
    const callFn = jest.fn().mockResolvedValue({ok: true});
    const repo = new FirebaseWatchPartyPollRepository(() => ({} as any), callFn);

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
    expect(callFn).toHaveBeenCalledWith('createPoll', expect.objectContaining({pollId: 'p1'}));

    await repo.publishPoll('r1', 'p1');
    expect(callFn).toHaveBeenCalledWith('publishPoll', {roomId: 'r1', pollId: 'p1'});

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
    expect(callFn).toHaveBeenCalledWith(
      'submitPollVote',
      expect.objectContaining({pollId: 'p1', optionId: 'o1'}),
    );

    await repo.closePoll('r1', 'p1');
    expect(callFn).toHaveBeenCalledWith('closePoll', {roomId: 'r1', pollId: 'p1'});
  });

  it('routes all Trivia privileged writes through authenticated Cloud Function caller', async () => {
    const callFn = jest.fn().mockResolvedValue({ok: true});
    const repo = new FirebaseWatchPartyTriviaRepository(() => ({} as any), callFn);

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
    expect(callFn).toHaveBeenCalledWith('createTriviaSession', expect.objectContaining({roomId: 'r1'}));

    await repo.startSession('r1', 's1');
    expect(callFn).toHaveBeenCalledWith('startTriviaSession', {roomId: 'r1', sessionId: 's1'});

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
      'o1',
      'Nolan directed it.',
    );
    expect(callFn).toHaveBeenCalledWith(
      'publishTriviaQuestion',
      expect.objectContaining({roomId: 'r1', sessionId: 's1', correctOptionId: 'o1'}),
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
    expect(callFn).toHaveBeenCalledWith(
      'submitTriviaAnswer',
      expect.objectContaining({questionId: 'q1', selectedOptionId: 'o1'}),
    );

    await repo.lockQuestion('r1', 's1', 'q1');
    expect(callFn).toHaveBeenCalledWith('lockTriviaQuestion', {
      roomId: 'r1',
      sessionId: 's1',
      questionId: 'q1',
    });

    await repo.revealAnswer('r1', 's1', 'q1');
    expect(callFn).toHaveBeenCalledWith('revealTriviaAnswer', {
      roomId: 'r1',
      sessionId: 's1',
      questionId: 'q1',
    });

    await repo.completeSession('r1', 's1');
    expect(callFn).toHaveBeenCalledWith('completeTriviaSession', {
      roomId: 'r1',
      sessionId: 's1',
    });
  });
});
