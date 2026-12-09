/**
 * Watch Party Poll Repository Contract (Firebase Day 1)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyPoll, WatchPartyPollVote} from './watchPartyPoll.types';

export interface WatchPartyPollRepository {
  getPoll(roomId: string, pollId: string): Promise<WatchPartyPoll | null>;
  getPolls(roomId: string): Promise<WatchPartyPoll[]>;
  getParticipantVote(
    roomId: string,
    pollId: string,
    participantId: string,
  ): Promise<WatchPartyPollVote | null>;
  subscribeToRoomPolls(
    roomId: string,
    onPolls: (polls: WatchPartyPoll[]) => void,
    onError?: (error: Error) => void,
  ): () => void;
  subscribeToPoll(
    roomId: string,
    pollId: string,
    onPoll: (poll: WatchPartyPoll | null) => void,
    onError?: (error: Error) => void,
  ): () => void;
  createPollDraft(poll: WatchPartyPoll): Promise<WatchPartyPoll>;
  publishPoll(roomId: string, pollId: string): Promise<void>;
  closePoll(roomId: string, pollId: string): Promise<void>;
  submitVote(
    vote: WatchPartyPollVote,
    userId?: string,
    profileId?: string,
  ): Promise<void>;
}
