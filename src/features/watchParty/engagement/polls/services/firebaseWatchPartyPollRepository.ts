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
  type Firestore,
} from 'firebase/firestore';
import {
  deserializeFirestorePoll,
  deserializeFirestorePollVote,
} from '../../shared/serializers/watchPartyFirestoreSerializers';
import {
  callWatchPartyFunction,
  fetchWatchPartyFirestoreCollection,
  getWatchPartyFirestore,
} from '../../shared/services/watchPartyFirestoreClient';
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

export type WatchPartyFunctionCaller = <TReq, TRes = unknown>(
  functionName: string,
  data: TReq,
) => Promise<TRes>;

export class FirebaseWatchPartyPollRepository implements WatchPartyPollRepository {
  constructor(
    private readonly dbProvider: () => Firestore = getWatchPartyFirestore,
    private readonly callFn: WatchPartyFunctionCaller = callWatchPartyFunction,
  ) {}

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

  async getPollsRest(roomId: string): Promise<WatchPartyPoll[]> {
    assertValidFirestoreId(roomId, 'roomId');
    const docs = await fetchWatchPartyFirestoreCollection(
      WATCH_PARTY_FIRESTORE_PATHS.polls(roomId),
    );
    return docs
      .filter(d => Boolean(d.pollId))
      .map(d => deserializeFirestorePoll(d as unknown as FirestorePoll))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async getPollVotesRest(roomId: string, pollId: string): Promise<WatchPartyPollVote[]> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    const docs = await fetchWatchPartyFirestoreCollection(
      WATCH_PARTY_FIRESTORE_PATHS.pollVotes(roomId, pollId),
    );
    return docs
      .filter(d => Boolean(d.voteId && d.selectedOptionId))
      .map(d => deserializeFirestorePollVote(d as unknown as FirestorePollVote));
  }

  async simulateDevVote(
    roomId: string,
    pollId: string,
    optionId: string,
    delta: 1 | -1,
  ): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    await this.callFn('simulateDevPollVote', {roomId, pollId, optionId, delta});
  }

  async createPollDraft(poll: WatchPartyPoll): Promise<WatchPartyPoll> {
    assertValidFirestoreId(poll.roomId, 'roomId');
    assertValidFirestoreId(poll.pollId, 'pollId');
    await this.callFn('createPoll', poll);
    return poll;
  }

  async publishPoll(roomId: string, pollId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    await this.callFn('publishPoll', {roomId, pollId});
  }

  async closePoll(roomId: string, pollId: string): Promise<void> {
    assertValidFirestoreId(roomId, 'roomId');
    assertValidFirestoreId(pollId, 'pollId');
    await this.callFn('closePoll', {roomId, pollId});
  }

  async submitVote(
    vote: WatchPartyPollVote,
    _userId?: string,
    _profileId?: string,
  ): Promise<void> {
    assertValidFirestoreId(vote.roomId, 'roomId');
    assertValidFirestoreId(vote.pollId, 'pollId');
    assertValidFirestoreId(vote.participantId, 'participantId');
    await this.callFn('submitPollVote', {
      roomId: vote.roomId,
      pollId: vote.pollId,
      optionId: vote.optionId,
      clientVoteId: vote.clientVoteId,
      correlationId: vote.correlationId,
    });
  }
}
