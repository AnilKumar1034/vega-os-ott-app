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
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  deserializeFirestorePoll,
  deserializeFirestorePollVote,
  serializePollToFirestore,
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

  subscribeToRoomPolls(
    roomId: string,
    onPolls: (polls: WatchPartyPoll[]) => void,
    onError?: (error: Error) => void,
  ): () => void {
    assertValidFirestoreId(roomId, 'roomId');
    const db = this.dbProvider();
    const q = query(
      collection(db, WATCH_PARTY_FIRESTORE_PATHS.polls(roomId)),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    return onSnapshot(
      q,
      snapshot => {
        const polls = snapshot.docs.map(d =>
          deserializeFirestorePoll(d.data() as FirestorePoll),
        );
        onPolls(polls);
      },
      err => {
        onError?.(err instanceof Error ? err : new Error('Failed to subscribe to room polls.'));
      },
    );
  }

  subscribeToPoll(
    roomId: string,
    pollId: string,
    onPoll: (poll: WatchPartyPoll | null) => void,
    onError?: (error: Error) => void,
  ): () => void {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.poll(roomId, pollId));
    return onSnapshot(
      ref,
      snapshot => {
        if (!snapshot.exists()) {
          onPoll(null);
          return;
        }
        onPoll(deserializeFirestorePoll(snapshot.data() as FirestorePoll));
      },
      err => {
        onError?.(err instanceof Error ? err : new Error('Failed to subscribe to poll.'));
      },
    );
  }

  async createPollDraft(poll: WatchPartyPoll): Promise<WatchPartyPoll> {
    assertValidFirestoreId(poll.roomId, 'roomId');
    assertValidFirestoreId(poll.pollId, 'pollId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.poll(poll.roomId, poll.pollId));
    const payload = serializePollToFirestore(poll);
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return poll;
  }

  /**
   * Note: Authoritative host-role enforcement and state transitions
   * will be moved to Day 4 Cloud Functions.
   */
  async publishPoll(roomId: string, pollId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.poll(roomId, pollId));
    await updateDoc(ref, {
      pollStatus: 'ACTIVE',
      publishedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  /**
   * Note: Authoritative host-role enforcement and final result lock
   * will be moved to Day 4 Cloud Functions.
   */
  async closePoll(roomId: string, pollId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    const db = this.dbProvider();
    const ref = doc(db, WATCH_PARTY_FIRESTORE_PATHS.poll(roomId, pollId));
    await updateDoc(ref, {
      pollStatus: 'CLOSED',
      closedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  /**
   * Uses deterministic vote document ID = participantId to prevent duplicate votes.
   * Note: Atomic totalVoteCount aggregation belongs to Day 4 Cloud Functions.
   */
  async submitVote(
    vote: WatchPartyPollVote,
    userId?: string,
    profileId?: string,
  ): Promise<void> {
    assertValidFirestoreId(vote.roomId, 'roomId');
    assertValidFirestoreId(vote.pollId, 'pollId');
    assertValidFirestoreId(vote.participantId, 'participantId');
    const db = this.dbProvider();
    const ref = doc(
      db,
      WATCH_PARTY_FIRESTORE_PATHS.pollVote(vote.roomId, vote.pollId, vote.participantId),
    );
    await setDoc(ref, {
      voteId: vote.voteId,
      clientVoteId: vote.clientVoteId ?? null,
      pollId: vote.pollId,
      roomId: vote.roomId,
      roomSessionId: vote.roomSessionId,
      participantId: vote.participantId,
      userId: userId ?? null,
      profileId: profileId ?? null,
      selectedOptionId: vote.optionId,
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      correlationId: vote.correlationId,
      voteStatus: vote.voteStatus,
    });
  }
}
