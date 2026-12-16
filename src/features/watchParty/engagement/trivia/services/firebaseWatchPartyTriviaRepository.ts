/**
 * Firebase Watch Party Trivia Repository Foundation (Firebase Day 1)
 * Room-scoped Firestore read foundation for Trivia sessions, public questions, answers, and scores.
 * Real-time onSnapshot listeners and Cloud Function writes are deferred to Days 3 & 4.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Firestore,
} from 'firebase/firestore';
import {
  deserializeFirestoreTriviaAnswer,
  deserializeFirestoreTriviaQuestion,
  deserializeFirestoreTriviaScore,
  deserializeFirestoreTriviaSession,
} from '../../shared/serializers/watchPartyFirestoreSerializers';
import {
  callWatchPartyFunction,
  fetchWatchPartyFirestoreCollection,
  getWatchPartyFirestore,
} from '../../shared/services/watchPartyFirestoreClient';
import type {WatchPartyFunctionCaller} from '../../polls/services/firebaseWatchPartyPollRepository';
import {
  assertValidFirestoreId,
  WATCH_PARTY_FIRESTORE_PATHS,
} from '../../shared/types/watchPartyEngagement.firestore.types';
import {
  FirestoreTriviaAnswer,
  FirestoreTriviaQuestion,
  FirestoreTriviaScore,
  FirestoreTriviaSession,
} from '../types/watchPartyTrivia.firestore.types';
import {WatchPartyTriviaRepository} from '../types/watchPartyTrivia.repository.types';
import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaParticipantScore,
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaSession,
} from '../types/watchPartyTrivia.types';

export class FirebaseWatchPartyTriviaRepository implements WatchPartyTriviaRepository {
  constructor(
    private readonly dbProvider: () => Firestore = getWatchPartyFirestore,
    private readonly callFn: WatchPartyFunctionCaller = callWatchPartyFunction,
  ) {}

  async getSession(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaSession | null> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.triviaSession(roomId, sessionId));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    return deserializeFirestoreTriviaSession(snap.data() as FirestoreTriviaSession);
  }

  async getSessions(roomId: string): Promise<WatchPartyTriviaSession[]> {
    assertValidFirestoreId(roomId, 'roomId');
    const db = this.dbProvider();
    const q = query(
      collection(db, WATCH_PARTY_FIRESTORE_PATHS.triviaSessions(roomId)),
      orderBy('createdAt', 'desc'),
      limit(10),
    );
    const snaps = await getDocs(q);
    return snaps.docs.map(d =>
      deserializeFirestoreTriviaSession(d.data() as FirestoreTriviaSession),
    );
  }

  async getQuestions(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaPublicQuestion[]> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const q = query(
      collection(db, WATCH_PARTY_FIRESTORE_PATHS.triviaQuestions(roomId, sessionId)),
      orderBy('displayOrder', 'asc'),
      limit(20),
    );
    const snaps = await getDocs(q);
    return snaps.docs.map(d =>
      deserializeFirestoreTriviaQuestion(d.data() as FirestoreTriviaQuestion),
    );
  }

  async getParticipantAnswer(
    roomId: string,
    sessionId: string,
    questionId: string,
    participantId: string,
  ): Promise<WatchPartyTriviaAnswer | null> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    assertValidFirestoreId(questionId, 'questionId');
    assertValidFirestoreId(participantId, 'participantId');
    const db = this.dbProvider();
    // Deterministic answer ID: `${questionId}_${participantId}`
    const answerDocId = `${questionId}_${participantId}`;
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.triviaAnswers(roomId, sessionId), answerDocId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    return deserializeFirestoreTriviaAnswer(snap.data() as FirestoreTriviaAnswer);
  }

  async getScores(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaParticipantScore[]> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const q = query(
      collection(db, WATCH_PARTY_FIRESTORE_PATHS.triviaScores(roomId, sessionId)),
      orderBy('totalPoints', 'desc'),
      limit(50),
    );
    const snaps = await getDocs(q);
    return snaps.docs.map(d =>
      deserializeFirestoreTriviaScore(d.data() as FirestoreTriviaScore),
    );
  }

  subscribeToSession(
    roomId: string,
    sessionId: string,
    onSession: (session: WatchPartyTriviaSession | null) => void,
    onError?: (error: Error) => void,
  ): () => void {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.triviaSession(roomId, sessionId));
    return onSnapshot(
      ref,
      snapshot => {
        if (!snapshot.exists()) {
          onSession(null);
          return;
        }
        onSession(deserializeFirestoreTriviaSession(snapshot.data() as FirestoreTriviaSession));
      },
      err => {
        onError?.(err instanceof Error ? err : new Error('Failed to subscribe to trivia session.'));
      },
    );
  }

  subscribeToQuestions(
    roomId: string,
    sessionId: string,
    onQuestions: (questions: WatchPartyTriviaPublicQuestion[]) => void,
    onError?: (error: Error) => void,
  ): () => void {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const q = query(
      collection(db, WATCH_PARTY_FIRESTORE_PATHS.triviaQuestions(roomId, sessionId)),
      orderBy('displayOrder', 'asc'),
      limit(20),
    );
    return onSnapshot(
      q,
      snapshot => {
        const questions = snapshot.docs.map(d =>
          deserializeFirestoreTriviaQuestion(d.data() as FirestoreTriviaQuestion),
        );
        onQuestions(questions);
      },
      err => {
        onError?.(
          err instanceof Error ? err : new Error('Failed to subscribe to trivia questions.'),
        );
      },
    );
  }

  async getSessionsRest(roomId: string): Promise<WatchPartyTriviaSession[]> {
    assertValidFirestoreId(roomId, 'roomId');
    const docs = await fetchWatchPartyFirestoreCollection(
      WATCH_PARTY_FIRESTORE_PATHS.triviaSessions(roomId),
    );
    return docs
      .filter(d => Boolean(d.triviaSessionId))
      .map(d => deserializeFirestoreTriviaSession(d as unknown as FirestoreTriviaSession))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async getQuestionsRest(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaPublicQuestion[]> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const docs = await fetchWatchPartyFirestoreCollection(
      WATCH_PARTY_FIRESTORE_PATHS.triviaQuestions(roomId, sessionId),
    );
    return docs
      .filter(d => Boolean(d.questionId))
      .map(d => deserializeFirestoreTriviaQuestion(d as unknown as FirestoreTriviaQuestion))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }

  async getScoresRest(
    roomId: string,
    sessionId: string,
  ): Promise<WatchPartyTriviaParticipantScore[]> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const docs = await fetchWatchPartyFirestoreCollection(
      WATCH_PARTY_FIRESTORE_PATHS.triviaScores(roomId, sessionId),
    );
    return docs
      .filter(d => Boolean(d.participantId))
      .map(d => deserializeFirestoreTriviaScore(d as unknown as FirestoreTriviaScore))
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }

  async createSession(session: WatchPartyTriviaSession): Promise<WatchPartyTriviaSession> {
    assertValidFirestoreId(session.roomId, 'roomId');
    assertValidFirestoreId(session.triviaSessionId, 'triviaSessionId');
    await this.callFn('createTriviaSession', {roomId: session.roomId, session});
    return session;
  }

  async startSession(roomId: string, sessionId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    await this.callFn('startTriviaSession', {roomId, sessionId});
  }

  async publishQuestion(
    roomId: string,
    sessionId: string,
    question: WatchPartyTriviaPublicQuestion,
    questionIndex: number,
    correctOptionId?: string,
    explanation?: string,
  ): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    assertValidFirestoreId(question.questionId, 'questionId');
    await this.callFn('publishTriviaQuestion', {
      roomId,
      sessionId,
      question,
      questionIndex,
      correctOptionId: correctOptionId ?? question.options[0]?.optionId,
      explanation,
    });
  }

  async lockQuestion(roomId: string, sessionId: string, questionId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    assertValidFirestoreId(questionId, 'questionId');
    await this.callFn('lockTriviaQuestion', {roomId, sessionId, questionId});
  }

  async revealAnswer(
    roomId: string,
    sessionId: string,
    questionId: string,
  ): Promise<{revealed: boolean; correctOptionId: string}> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    assertValidFirestoreId(questionId, 'questionId');
    return this.callFn('revealTriviaAnswer', {roomId, sessionId, questionId});
  }

  async completeSession(roomId: string, sessionId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    await this.callFn('completeTriviaSession', {roomId, sessionId});
  }

  async submitAnswer(
    answer: WatchPartyTriviaAnswer,
    _userId?: string,
    _profileId?: string,
  ): Promise<void> {
    assertValidFirestoreId(answer.roomId, 'roomId');
    assertValidFirestoreId(answer.triviaSessionId, 'triviaSessionId');
    assertValidFirestoreId(answer.questionId, 'questionId');
    assertValidFirestoreId(answer.participantId, 'participantId');
    await this.callFn('submitTriviaAnswer', {
      roomId: answer.roomId,
      sessionId: answer.triviaSessionId,
      questionId: answer.questionId,
      selectedOptionId: answer.selectedOptionId,
      clientAnswerId: answer.clientAnswerId,
      correlationId: answer.correlationId,
    });
  }
}
