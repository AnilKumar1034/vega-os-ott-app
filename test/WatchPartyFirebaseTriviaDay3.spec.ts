/**
 * Watch Party Firebase Real-Time Trivia Delivery Tests (Firebase Day 3)
 */

import * as firestore from 'firebase/firestore';
import {FirebaseWatchPartyTriviaRepository} from '../src/features/watchParty/engagement/trivia/services/firebaseWatchPartyTriviaRepository';
import {
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaSession,
} from '../src/features/watchParty/engagement/trivia/types/watchPartyTrivia.types';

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

const makeSession = (): WatchPartyTriviaSession => ({
  triviaSessionId: 'sess_1',
  roomId: 'room_1',
  roomSessionId: 'session_room_1',
  createdByParticipantId: 'host_1',
  sessionStatus: 'READY',
  sessionTitle: 'Movie Trivia',
  category: 'DIRECTORS',
  questionCount: 3,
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
  correlationId: 'corr_1',
  schemaVersion: 1,
});

const makePublicQuestion = (): WatchPartyTriviaPublicQuestion => ({
  questionId: 'q_1',
  triviaSessionId: 'sess_1',
  questionText: 'Who directed Inception?',
  questionType: 'multiple_choice',
  options: [
    {optionId: 'o1', optionText: 'Nolan', displayOrder: 0},
    {optionId: 'o2', optionText: 'Spielberg', displayOrder: 1},
  ],
  category: 'DIRECTORS',
  difficulty: 'easy',
  displayOrder: 0,
  points: 100,
  timeLimitSeconds: 20,
  questionStatus: 'DRAFT',
});

describe('FirebaseWatchPartyTriviaRepository (Day 3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('subscribes to trivia session, handles missing docs, forwards errors, and cleans up', () => {
    const unsubMock = jest.fn();
    (firestore.onSnapshot as jest.Mock).mockImplementation((_ref, onNext, onErr) => {
      onNext({exists: () => false});
      onNext({exists: () => true, data: () => makeSession()});
      onErr(new Error('session sub error'));
      return unsubMock;
    });

    const repo = new FirebaseWatchPartyTriviaRepository(() => ({} as any));
    const onSession = jest.fn();
    const onError = jest.fn();

    const unsub = repo.subscribeToSession('room_1', 'sess_1', onSession, onError);
    expect(onSession).toHaveBeenNthCalledWith(1, null);
    expect(onSession).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({triviaSessionId: 'sess_1'}),
    );
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    unsub();
    expect(unsubMock).toHaveBeenCalled();
  });

  it('subscribes to public questions without exposing correctOptionId', () => {
    const unsubMock = jest.fn();
    (firestore.onSnapshot as jest.Mock).mockImplementation((_q, onNext) => {
      onNext({docs: [{data: () => makePublicQuestion()}]});
      return unsubMock;
    });

    const repo = new FirebaseWatchPartyTriviaRepository(() => ({} as any));
    const onQuestions = jest.fn();

    const unsub = repo.subscribeToQuestions('room_1', 'sess_1', onQuestions);
    expect(onQuestions).toHaveBeenCalledWith([
      expect.objectContaining({questionId: 'q_1'}),
    ]);
    expect((onQuestions.mock.calls[0][0][0] as any).correctOptionId).toBeUndefined();
    unsub();
    expect(unsubMock).toHaveBeenCalled();
  });

  it('creates, starts, publishes question without secret, locks, completes, and submits deterministic answer', async () => {
    const repo = new FirebaseWatchPartyTriviaRepository(() => ({} as any));
    const session = makeSession();
    const q = makePublicQuestion();

    await repo.createSession(session);
    expect(firestore.setDoc).toHaveBeenCalledTimes(1);

    await repo.startSession('room_1', 'sess_1');
    expect(firestore.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({sessionStatus: 'ACTIVE'}),
    );

    await repo.publishQuestion('room_1', 'sess_1', q, 0);
    const publishedPayload = (firestore.setDoc as jest.Mock).mock.calls[1][1];
    expect(publishedPayload.correctOptionId).toBeUndefined();
    expect(publishedPayload.questionStatus).toBe('ANSWERING');

    await repo.submitAnswer(
      {
        answerId: 'ans_1',
        triviaSessionId: 'sess_1',
        questionId: 'q_1',
        roomId: 'room_1',
        roomSessionId: 'session_room_1',
        participantId: 'guest_1',
        selectedOptionId: 'o1',
        submittedAt: '2026-12-09T00:00:00.000Z',
        responseStatus: 'accepted',
        correlationId: 'corr_a1',
      },
      'uid_1',
      'prof_1',
    );
    expect(firestore.doc).toHaveBeenCalledWith(
      expect.anything(),
      'watchPartyRooms/room_1/triviaSessions/sess_1/answers',
      'q_1_guest_1',
    );

    await repo.lockQuestion('room_1', 'sess_1', 'q_1');
    expect(firestore.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({questionStatus: 'LOCKED'}),
    );

    await repo.completeSession('room_1', 'sess_1');
    expect(firestore.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({sessionStatus: 'COMPLETED'}),
    );
  });
});
