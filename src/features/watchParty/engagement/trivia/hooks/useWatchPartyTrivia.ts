/**
 * Watch Party Trivia Hook (Day 6)
 * Subscribes to room/session-scoped trivia sessions and exposes host & participant actions.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useMemo, useState} from 'react';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {watchPartyTriviaService} from '../services/watchPartyTriviaService';
import {WatchPartyTriviaCreateInput, WatchPartyTriviaSession} from '../types/watchPartyTrivia.types';

export const useWatchPartyTrivia = (context: WatchPartyEngagementContext) => {
  const [sessions, setSessions] = useState<WatchPartyTriviaSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsub = watchPartyTriviaService.subscribe(context, next => {
      setSessions(next);
    });
    return () => {
      unsub();
    };
  }, [context.roomId, context.roomSessionId, context.participantId, context.activeProfileId]);

  const activeSession = useMemo(
    () =>
      sessions.find(s => s.sessionStatus === 'ACTIVE' || s.sessionStatus === 'READY') ??
      sessions.find(s => s.sessionStatus === 'COMPLETED') ??
      null,
    [sessions],
  );

  const activeQuestion = useMemo(
    () => (activeSession ? watchPartyTriviaService.getActiveQuestion(activeSession.triviaSessionId) : null),
    [activeSession, sessions],
  );

  const participantAnswer = useMemo(
    () =>
      activeQuestion
        ? watchPartyTriviaService.getParticipantAnswer(context, activeQuestion.questionId)
        : null,
    [activeQuestion, context.participantId, sessions],
  );

  const leaderboard = useMemo(
    () =>
      activeSession
        ? watchPartyTriviaService.getLeaderboard(context, activeSession.triviaSessionId)
        : null,
    [activeSession, context.roomId, context.roomSessionId, sessions],
  );

  const createAndStart = useCallback(
    async (input: WatchPartyTriviaCreateInput) => {
      setIsSubmitting(true);
      setError(null);
      try {
        const created = await watchPartyTriviaService.createTriviaSession(context, input);
        if (!created.success || !created.data) {
          setError(created.message ?? 'Failed to create trivia.');
          return created;
        }
        const started = await watchPartyTriviaService.startTriviaSession(
          context,
          created.data.triviaSessionId,
        );
        if (!started.success) {
          setError(started.message ?? 'Failed to start trivia.');
        }
        return started;
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const submitAnswer = useCallback(
    async (triviaSessionId: string, questionId: string, optionId: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        const res = await watchPartyTriviaService.submitTriviaAnswer(
          context,
          triviaSessionId,
          questionId,
          optionId,
        );
        if (!res.success) {
          setError(res.message ?? 'Failed to submit answer.');
        }
        return res;
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const revealAnswer = useCallback(
    async (triviaSessionId: string, questionId: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        return await watchPartyTriviaService.lockAndRevealQuestion(
          context,
          triviaSessionId,
          questionId,
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const nextQuestion = useCallback(
    async (triviaSessionId: string, nextIndex: number) => {
      setIsSubmitting(true);
      setError(null);
      try {
        return await watchPartyTriviaService.publishQuestionAtIndex(
          context,
          triviaSessionId,
          nextIndex,
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const endSession = useCallback(
    async (triviaSessionId: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        return await watchPartyTriviaService.endTriviaSession(context, triviaSessionId);
      } finally {
        setIsSubmitting(false);
      }
    },
    [context],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    sessions,
    activeSession,
    activeQuestion,
    participantAnswer,
    leaderboard,
    error,
    isSubmitting,
    createAndStart,
    submitAnswer,
    revealAnswer,
    nextQuestion,
    endSession,
    clearError,
  };
};
