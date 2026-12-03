/**
 * Watch Party Polls Hook (Day 5)
 * Subscribes to room/session-scoped polls and exposes creation, voting, and management actions.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useState} from 'react';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {watchPartyPollService} from '../services/watchPartyPollService';
import {
  WatchPartyPoll,
  WatchPartyPollCreateInput,
  WatchPartyPollOperationResult,
  WatchPartyPollVote,
} from '../types/watchPartyPoll.types';

export const useWatchPartyPolls = (context: WatchPartyEngagementContext) => {
  const [polls, setPolls] = useState<WatchPartyPoll[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsub = watchPartyPollService.subscribe(context, nextPolls => {
      setPolls(nextPolls);
    });
    return () => {
      unsub();
    };
  }, [context.roomId, context.roomSessionId, context.participantId, context.activeProfileId]);

  const createAndPublishPoll = useCallback(
    async (
      input: WatchPartyPollCreateInput,
    ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const created = await watchPartyPollService.createPoll(context, input);
        if (!created.success || !created.data) {
          setError(created.message ?? 'Failed to create poll.');
          return created;
        }
        const published = await watchPartyPollService.publishPoll(context, created.data.pollId);
        if (!published.success) {
          setError(published.message ?? 'Failed to publish poll.');
        }
        return published;
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const submitVote = useCallback(
    async (
      pollId: string,
      optionId: string,
      clientVoteId?: string,
    ): Promise<WatchPartyPollOperationResult<WatchPartyPollVote>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const result = await watchPartyPollService.submitPollVote(
          context,
          pollId,
          optionId,
          clientVoteId,
        );
        if (!result.success) {
          setError(result.message ?? 'Failed to submit vote.');
        }
        return result;
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const closePoll = useCallback(
    async (pollId: string): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const result = await watchPartyPollService.closePoll(context, pollId);
        if (!result.success) {
          setError(result.message ?? 'Failed to close poll.');
        }
        return result;
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const cancelPoll = useCallback(
    async (pollId: string): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const result = await watchPartyPollService.cancelPoll(context, pollId);
        if (!result.success) {
          setError(result.message ?? 'Failed to cancel poll.');
        }
        return result;
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    polls,
    error,
    isSubmitting,
    createAndPublishPoll,
    submitVote,
    closePoll,
    cancelPoll,
    clearError,
  };
};
