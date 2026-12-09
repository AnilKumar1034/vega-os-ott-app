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
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  deserializeFirestoreTriviaAnswer,
  deserializeFirestoreTriviaQuestion,
  deserializeFirestoreTriviaScore,
  deserializeFirestoreTriviaSession,
} from '../../shared/serializers/watchPartyFirestoreSerializers';
import {getWatchPartyFirestore} from '../../shared/services/watchPartyFirestoreClient';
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
  constructor(private readonly dbProvider: () => Firestore = getWatchPartyFirestore) {}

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

  async createSession(session: WatchPartyTriviaSession): Promise<WatchPartyTriviaSession> {
    assertValidFirestoreId(session.roomId, 'roomId');
    assertValidFirestoreId(session.triviaSessionId, 'triviaSessionId');
    const db = this.dbProvider();
    const ref = doc(
      db,
      WATCH_PARTY_FIRESTORE_PATHS.triviaSession(session.roomId, session.triviaSessionId),
    );
    await setDoc(ref, {
      ...session,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return session;
  }

  async startSession(roomId: string, sessionId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.triviaSession(roomId, sessionId));
    await updateDoc(ref, {
      sessionStatus: 'ACTIVE',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  /**
   * Publishes participant-readable question data WITHOUT correctOptionId or explanation.
   * Authoritative answer keys remain in questionSecrets/{questionId} for Day 4 Cloud Functions.
   */
  async publishQuestion(
    roomId: string,
    sessionId: string,
    question: WatchPartyTriviaPublicQuestion,
    questionIndex: number,
  ): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    assertValidFirestoreId(question.questionId, 'questionId');
    const db = this.dbProvider();
    const qRef = doc(
      db,
      WATCH_PARTY_FIRESTORE_PATHS.triviaQuestion(roomId, sessionId, question.questionId),
    );
    await setDoc(qRef, {
      questionId: question.questionId,
      triviaSessionId: sessionId,
      roomId,
      questionText: question.questionText,
      questionType: question.questionType,
      options: question.options,
      category: question.category,
      difficulty: question.difficulty,
      displayOrder: question.displayOrder,
      points: question.points,
      timeLimitSeconds: question.timeLimitSeconds,
      questionStatus: 'ANSWERING',
      publishedAt: serverTimestamp(),
      deadlineAt: question.deadlineAt ?? null,
      createdAt: serverTimestamp(),
    });

    const sRef = doc(db, WATCH_PARTY_FIRESTORE_PATHS.triviaSession(roomId, sessionId));
    await updateDoc(sRef, {
      currentQuestionIndex: questionIndex,
      updatedAt: serverTimestamp(),
    });
  }

  async lockQuestion(roomId: string, sessionId: string, questionId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    assertValidFirestoreId(questionId, 'questionId');
    const db = this.dbProvider();
    const qRef = doc(
      db,
      WATCH_PARTY_FIRESTORE_PATHS.triviaQuestion(roomId, sessionId, questionId),
    );
    await updateDoc(qRef, {
      questionStatus: 'LOCKED',
      lockedAt: serverTimestamp(),
    });
  }

  async completeSession(roomId: string, sessionId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(sessionId, 'sessionId');
    const db = this.dbProvider();
    const sRef = doc(db, WATCH_PARTY_FIRESTORE_PATHS.triviaSession(roomId, sessionId));
    await updateDoc(sRef, {
      sessionStatus: 'COMPLETED',
      endedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  /**
   * Uses deterministic answer document ID `${questionId}_${participantId}`
   * to prevent duplicate submissions. Authoritative scoring belongs to Day 4 Cloud Functions.
   */
  async submitAnswer(
    answer: WatchPartyTriviaAnswer,
    userId?: string,
    profileId?: string,
  ): Promise<void> {
    assertValidFirestoreId(answer.roomId, 'roomId');
    assertValidFirestoreId(answer.triviaSessionId, 'triviaSessionId');
    assertValidFirestoreId(answer.questionId, 'questionId');
    assertValidFirestoreId(answer.participantId, 'participantId');
    const db = this.dbProvider();
    const answerDocId = `${answer.questionId}_${answer.participantId}`;
    const ref = doc(
      db,
      WATCH_PARTY_FIRESTORE_PATHS.triviaAnswers(answer.roomId, answer.triviaSessionId),
      answerDocId,
    );
    await setDoc(ref, {
      answerId: answer.answerId,
      clientAnswerId: answer.clientAnswerId ?? null,
      triviaSessionId: answer.triviaSessionId,
      questionId: answer.questionId,
      roomId: answer.roomId,
      roomSessionId: answer.roomSessionId,
      participantId: answer.participantId,
      userId: userId ?? null,
      profileId: profileId ?? null,
      selectedOptionId: answer.selectedOptionId,
      submittedAt: serverTimestamp(),
      responseStatus: answer.responseStatus,
      correlationId: answer.correlationId,
    });
  }
}
