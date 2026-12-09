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
}
