/**
 * Firebase Watch Party Poll Repository Foundation (Firebase Day 1)
 * Room-scoped Firestore read foundation for Polls.
 * Real-time onSnapshot listeners and Cloud Function writes are deferred to Days 2 & 4.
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
  deserializeFirestorePoll,
  deserializeFirestorePollVote,
} from '../../shared/serializers/watchPartyFirestoreSerializers';
import {getWatchPartyFirestore} from '../../shared/services/watchPartyFirestoreClient';
import {
  assertValidFirestoreId,
  WATCH_PARTY_FIRESTORE_PATHS,
} from '../../shared/types/watchPartyEngagement.firestore.types';
import {
  FirestorePoll,
  FirestorePollVote,
} from '../types/watchPartyPoll.firestore.types';
import {WatchPartyPollRepository} from '../types/watchPartyPoll.repository.types';
import {WatchPartyPoll, WatchPartyPollVote} from '../types/watchPartyPoll.types';

export class FirebaseWatchPartyPollRepository implements WatchPartyPollRepository {
  constructor(private readonly dbProvider: () => Firestore = getWatchPartyFirestore) {}

  async getPoll(roomId: string, pollId: string): Promise<WatchPartyPoll | null> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.poll(roomId, pollId));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    return deserializeFirestorePoll(snap.data() as FirestorePoll);
  }

  async getPolls(roomId: string): Promise<WatchPartyPoll[]> {
    assertValidFirestoreId(roomId, 'roomId');
    const db = this.dbProvider();
    const q = query(
      collection(db, WATCH_PARTY_FIRESTORE_PATHS.polls(roomId)),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snaps = await getDocs(q);
    return snaps.docs.map(d => deserializeFirestorePoll(d.data() as FirestorePoll));
  }

  async getParticipantVote(
    roomId: string,
    pollId: string,
    participantId: string,
  ): Promise<WatchPartyPollVote | null> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    assertValidFirestoreId(participantId, 'participantId');
    const db = this.dbProvider();
    // Deterministic vote document ID = participantId enforces 1 vote per participant per poll
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.pollVote(roomId, pollId, participantId));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    return deserializeFirestorePollVote(snap.data() as FirestorePollVote);
  }
}
