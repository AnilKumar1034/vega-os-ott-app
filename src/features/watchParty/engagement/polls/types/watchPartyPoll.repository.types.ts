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
}
