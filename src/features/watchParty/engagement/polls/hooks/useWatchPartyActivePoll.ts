/**
 * Watch Party Active Poll & Results Hooks (Day 5)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useMemo} from 'react';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {watchPartyPollService} from '../services/watchPartyPollService';
import {WatchPartyPoll, WatchPartyPollResults, WatchPartyPollVote} from '../types/watchPartyPoll.types';

export const useWatchPartyActivePoll = (
  polls: readonly WatchPartyPoll[],
  context: WatchPartyEngagementContext,
): {activePoll: WatchPartyPoll | null; participantVote: WatchPartyPollVote | null} => {
  return useMemo(() => {
    const activePoll = polls.find(p => p.pollStatus === 'ACTIVE') ?? null;
    const participantVote = activePoll
      ? watchPartyPollService.getParticipantVote(context, activePoll.pollId)
      : null;
    return {activePoll, participantVote};
  }, [polls, context.roomId, context.roomSessionId, context.participantId]);
};

export const useWatchPartyPollResults = (
  poll: WatchPartyPoll | null,
  context: WatchPartyEngagementContext,
): WatchPartyPollResults | null => {
  return useMemo(() => {
    if (!poll) {
      return null;
    }
    const res = watchPartyPollService.getPollResults(context, poll.pollId);
    return res.success && res.data ? res.data : null;
  }, [poll, context.roomId, context.roomSessionId, context.participantRole]);
};
