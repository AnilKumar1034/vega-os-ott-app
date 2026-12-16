/**
 * Watch Party Polls Hook (Day 5 + Firebase Live Integration)
 * Uses real Firebase Cloud Functions & Firestore in app runtime;
 * preserves deterministic mock service in Jest unit tests.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {callWatchPartyFunction} from '../../shared/services/watchPartyFirestoreClient';
import {FirebaseWatchPartyPollRepository} from '../services/firebaseWatchPartyPollRepository';
import {calculatePollResults, canViewPollResults} from '../services/watchPartyPollResultsService';
import {watchPartyPollService} from '../services/watchPartyPollService';
import {
  WatchPartyPoll,
  WatchPartyPollCreateInput,
  WatchPartyPollOperationResult,
  WatchPartyPollResults,
  WatchPartyPollVote,
} from '../types/watchPartyPoll.types';

const isJestEnv = (): boolean =>
  typeof process !== 'undefined' && Boolean(process.env?.JEST_WORKER_ID);

export const useWatchPartyPolls = (context: WatchPartyEngagementContext) => {
  const [polls, setPolls] = useState<WatchPartyPoll[]>([]);
  const [remoteVotes, setRemoteVotes] = useState<WatchPartyPollVote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pollRepo = useMemo(() => new FirebaseWatchPartyPollRepository(), []);
  const roomRegisteredRef = useRef(false);

  const refreshRemoteState = useCallback(async () => {
    const remotePolls = await pollRepo.getPollsRest(context.roomId);
    setPolls(remotePolls);
    const target =
      remotePolls.find(p => p.pollStatus === 'ACTIVE') ??
      remotePolls.find(p => p.pollStatus === 'CLOSED' || p.pollStatus === 'EXPIRED') ??
      null;
    if (target) {
      const votes = await pollRepo.getPollVotesRest(context.roomId, target.pollId);
      setRemoteVotes(votes);
    } else {
      setRemoteVotes([]);
    }
  }, [context.roomId, pollRepo]);

  useEffect(() => {
    if (isJestEnv()) {
      const unsub = watchPartyPollService.subscribe(context, nextPolls => {
        setPolls(nextPolls);
      });
      return () => {
        unsub();
      };
    }

    let cancelled = false;
    const syncPolls = async () => {
      try {
        if (!roomRegisteredRef.current) {
          await callWatchPartyFunction('registerWatchPartyRoom', {
            roomId: context.roomId,
            participantId: context.participantId,
          });
          roomRegisteredRef.current = true;
        }
        if (!cancelled) {
          await refreshRemoteState();
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('[WatchPartyPolls] Firebase sync error:', err);
        }
      }
    };

    syncPolls();
    const timer = setInterval(syncPolls, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    context.roomId,
    context.roomSessionId,
    context.participantId,
    context.activeProfileId,
    pollRepo,
  ]);

  const createAndPublishPoll = useCallback(
    async (
      input: WatchPartyPollCreateInput,
    ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
          const created = await watchPartyPollService.createPoll(context, input);
          if (!created.success || !created.data) {
            setError(created.message ?? 'Failed to create poll.');
            return created;
          }
          const published = await watchPartyPollService.publishPoll(
            context,
            created.data.pollId,
          );
          if (!published.success) {
            setError(published.message ?? 'Failed to publish poll.');
          }
          return published;
        }

        const nowIso = new Date().toISOString();
        const pollId = `poll_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const correlationId = `cf_${Date.now()}`;
        const draft: WatchPartyPoll = {
          pollId,
          clientPollId: input.clientPollId,
          roomId: context.roomId,
          roomSessionId: context.roomSessionId,
          createdByParticipantId: context.participantId,
          createdByRole: context.participantRole,
          question: input.question.trim(),
          options: input.options.map((o, idx) => ({
            optionId: o.optionId || `opt_${pollId}_${idx + 1}`,
            optionText: o.optionText.trim(),
            displayOrder: o.displayOrder ?? idx,
          })),
          pollStatus: 'DRAFT',
          createdAt: nowIso,
          totalVoteCount: 0,
          resultsVisibility: input.resultsVisibility ?? 'AFTER_CLOSE',
          votePolicy: 'SINGLE_VOTE',
          correlationId,
          schemaVersion: 1,
        };

        await pollRepo.createPollDraft(draft);
        await pollRepo.publishPoll(context.roomId, pollId);
        const remotePolls = await pollRepo.getPollsRest(context.roomId);
        setPolls(remotePolls);
        return {
          success: true,
          data: remotePolls.find(p => p.pollId === pollId) ?? {...draft, pollStatus: 'ACTIVE'},
          correlationId,
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to create poll.';
        setError(msg);
        return {
          success: false,
          errorCode: 'POLL_CREATION_FAILED',
          message: msg,
          correlationId: `err_${Date.now()}`,
        };
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, pollRepo],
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
        if (isJestEnv()) {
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
        }

        const correlationId = `cf_vote_${Date.now()}`;
        const vote: WatchPartyPollVote = {
          voteId: `vote_${Date.now()}`,
          clientVoteId: clientVoteId ?? `cv_${pollId}_${context.participantId}`,
          pollId,
          roomId: context.roomId,
          roomSessionId: context.roomSessionId,
          participantId: context.participantId,
          optionId,
          submittedAt: new Date().toISOString(),
          correlationId,
          voteStatus: 'accepted',
        };
        await pollRepo.submitVote(vote);
        await refreshRemoteState();
        return {success: true, data: vote, correlationId};
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to submit vote.';
        setError(msg);
        return {
          success: false,
          errorCode: 'POLL_VOTE_FAILED',
          message: msg,
          correlationId: `err_${Date.now()}`,
        };
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, pollRepo],
  );

  const closePoll = useCallback(
    async (pollId: string): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
          const result = await watchPartyPollService.closePoll(context, pollId);
          if (!result.success) {
            setError(result.message ?? 'Failed to close poll.');
          }
          return result;
        }

        await pollRepo.closePoll(context.roomId, pollId);
        const remotePolls = await pollRepo.getPollsRest(context.roomId);
        setPolls(remotePolls);
        return {
          success: true,
          data: remotePolls.find(p => p.pollId === pollId),
          correlationId: `cf_close_${Date.now()}`,
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to close poll.';
        setError(msg);
        return {
          success: false,
          errorCode: 'POLL_UNKNOWN_ERROR',
          message: msg,
          correlationId: `err_${Date.now()}`,
        };
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, pollRepo],
  );

  const cancelPoll = useCallback(
    async (pollId: string): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
          const result = await watchPartyPollService.cancelPoll(context, pollId);
          if (!result.success) {
            setError(result.message ?? 'Failed to cancel poll.');
          }
          return result;
        }
        return closePoll(pollId);
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, closePoll],
  );

  const simulateDevVote = useCallback(
    async (pollId: string, optionId: string, delta: 1 | -1): Promise<void> => {
      if (isJestEnv()) {
        watchPartyPollService.simulateDevVote(context, pollId, optionId, delta);
        return;
      }
      try {
        setError(null);
        await pollRepo.simulateDevVote(context.roomId, pollId, optionId, delta);
        await refreshRemoteState();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to simulate vote.');
      }
    },
    [context, pollRepo, refreshRemoteState],
  );

  const liveResults: WatchPartyPollResults | null = useMemo(() => {
    if (isJestEnv()) {
      return null;
    }
    const target =
      polls.find(p => p.pollStatus === 'ACTIVE') ??
      polls.find(p => p.pollStatus === 'CLOSED' || p.pollStatus === 'EXPIRED') ??
      null;
    if (!target || !canViewPollResults(target, context.participantRole)) {
      return null;
    }
    return calculatePollResults(target, remoteVotes);
  }, [polls, remoteVotes, context.participantRole]);

  const clearError = useCallback(() => setError(null), []);

  return {
    polls,
    liveResults,
    error,
    isSubmitting,
    createAndPublishPoll,
    submitVote,
    closePoll,
    cancelPoll,
    simulateDevVote,
    clearError,
  };
};
