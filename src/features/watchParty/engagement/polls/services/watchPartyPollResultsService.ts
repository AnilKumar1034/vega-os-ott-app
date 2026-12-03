/**
 * Watch Party Poll Results Service (Day 5)
 * Pure aggregate calculation for poll votes, percentages, winners, and ties.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyPoll,
  WatchPartyPollOptionResult,
  WatchPartyPollResults,
  WatchPartyPollVote,
} from '../types/watchPartyPoll.types';

export const calculatePollResults = (
  poll: WatchPartyPoll,
  votes: readonly WatchPartyPollVote[],
  nowIso: string = new Date().toISOString(),
): WatchPartyPollResults => {
  const validOptionIds = new Set(poll.options.map(o => o.optionId));
  const counts = new Map<string, number>();
  poll.options.forEach(o => counts.set(o.optionId, 0));

  let totalVoteCount = 0;
  for (const vote of votes) {
    if (
      vote.pollId === poll.pollId &&
      vote.roomId === poll.roomId &&
      vote.roomSessionId === poll.roomSessionId &&
      vote.voteStatus === 'accepted' &&
      validOptionIds.has(vote.optionId)
    ) {
      counts.set(vote.optionId, (counts.get(vote.optionId) ?? 0) + 1);
      totalVoteCount += 1;
    }
  }

  let maxCount = 0;
  counts.forEach(c => {
    if (c > maxCount) {
      maxCount = c;
    }
  });

  const winningOptionIds: string[] = [];
  if (totalVoteCount > 0 && maxCount > 0) {
    poll.options.forEach(o => {
      if ((counts.get(o.optionId) ?? 0) === maxCount) {
        winningOptionIds.push(o.optionId);
      }
    });
  }

  const isTie = winningOptionIds.length > 1;
  const winSet = new Set(winningOptionIds);

  const options: WatchPartyPollOptionResult[] = [...poll.options]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map(o => {
      const voteCount = counts.get(o.optionId) ?? 0;
      const percentage =
        totalVoteCount > 0 ? Math.round((voteCount / totalVoteCount) * 100) : 0;
      return {
        pollId: poll.pollId,
        optionId: o.optionId,
        optionText: o.optionText,
        voteCount,
        percentage,
        isWinningOption: winSet.has(o.optionId) && !isTie,
        isTie: winSet.has(o.optionId) && isTie,
      };
    });

  return {
    pollId: poll.pollId,
    roomId: poll.roomId,
    roomSessionId: poll.roomSessionId,
    totalVoteCount,
    options,
    winningOptionIds,
    isTie,
    calculatedAt: nowIso,
  };
};

export const canViewPollResults = (
  poll: WatchPartyPoll,
  participantRole: 'host' | 'participant',
): boolean => {
  if (poll.pollStatus === 'CANCELED') {
    return false;
  }
  if (poll.pollStatus === 'CLOSED' || poll.pollStatus === 'EXPIRED') {
    return true;
  }
  if (poll.resultsVisibility === 'LIVE') {
    return true;
  }
  if (poll.resultsVisibility === 'HOST_ONLY' || poll.resultsVisibility === 'AFTER_CLOSE') {
    return participantRole === 'host';
  }
  return false;
};
