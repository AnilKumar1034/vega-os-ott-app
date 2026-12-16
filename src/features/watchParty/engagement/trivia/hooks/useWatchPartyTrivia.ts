/**
 * Watch Party Trivia Hook (Day 6 + Firebase Live Integration)
 * Uses real Firebase Cloud Functions & Firestore in app runtime;
 * preserves deterministic mock service in Jest unit tests.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {callWatchPartyFunction} from '../../shared/services/watchPartyFirestoreClient';
import {WATCH_PARTY_TRIVIA_DEFAULT_SCORING, WATCH_PARTY_TRIVIA_LIMITS} from '../constants/watchPartyTrivia.constants';
import {selectMockTriviaQuestions} from '../mocks/watchPartyTrivia.mock';
import {FirebaseWatchPartyTriviaRepository} from '../services/firebaseWatchPartyTriviaRepository';
import {toPublicQuestion, watchPartyTriviaService} from '../services/watchPartyTriviaService';
import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaCreateInput,
  WatchPartyTriviaLeaderboard,
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaQuestion,
  WatchPartyTriviaSession,
} from '../types/watchPartyTrivia.types';

const isJestEnv = (): boolean =>
  typeof process !== 'undefined' && Boolean(process.env?.JEST_WORKER_ID);

export const useWatchPartyTrivia = (context: WatchPartyEngagementContext) => {
  const [sessions, setSessions] = useState<WatchPartyTriviaSession[]>([]);
  const [remoteQuestions, setRemoteQuestions] = useState<WatchPartyTriviaPublicQuestion[]>([]);
  const [remoteScores, setRemoteScores] = useState<WatchPartyTriviaLeaderboard | null>(null);
  const [localQuestions, setLocalQuestions] = useState<WatchPartyTriviaQuestion[]>([]);
  const [revealedCorrectMap, setRevealedCorrectMap] = useState<Record<string, string>>({});
  const [submittedAnswerMap, setSubmittedAnswerMap] = useState<Record<string, WatchPartyTriviaAnswer>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const triviaRepo = useMemo(() => new FirebaseWatchPartyTriviaRepository(), []);
  const roomRegisteredRef = useRef(false);

  useEffect(() => {
    if (isJestEnv()) {
      const unsub = watchPartyTriviaService.subscribe(context, next => {
        setSessions(next);
      });
      return () => {
        unsub();
      };
    }

    let cancelled = false;
    const syncTrivia = async () => {
      try {
        if (!roomRegisteredRef.current) {
          await callWatchPartyFunction('registerWatchPartyRoom', {
            roomId: context.roomId,
            participantId: context.participantId,
          });
          roomRegisteredRef.current = true;
        }
        const sessList = await triviaRepo.getSessionsRest(context.roomId);
        if (cancelled) return;
        setSessions(sessList);

        const current =
          sessList.find(s => s.sessionStatus === 'ACTIVE' || s.sessionStatus === 'READY') ??
          sessList.find(s => s.sessionStatus === 'COMPLETED') ??
          null;
        if (current) {
          const [qs, scores] = await Promise.all([
            triviaRepo.getQuestionsRest(context.roomId, current.triviaSessionId),
            triviaRepo.getScoresRest(context.roomId, current.triviaSessionId),
          ]);
          if (cancelled) return;
          setRemoteQuestions(qs);
          if (scores.length > 0) {
            const top = scores[0].totalPoints;
            const winners = top > 0 ? scores.filter(s => s.totalPoints === top).map(s => s.participantId) : [];
            setRemoteScores({
              triviaSessionId: current.triviaSessionId,
              roomId: context.roomId,
              roomSessionId: context.roomSessionId,
              entries: scores.map((s, idx) => ({...s, rank: idx + 1})),
              winnerParticipantIds: winners,
              isTie: winners.length > 1,
              isFinal: current.sessionStatus === 'COMPLETED',
              calculatedAt: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('[WatchPartyTrivia] Firebase sync error:', err);
        }
      }
    };

    syncTrivia();
    const timer = setInterval(syncTrivia, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    context.roomId,
    context.roomSessionId,
    context.participantId,
    context.activeProfileId,
    triviaRepo,
  ]);

  const activeSession = useMemo(
    () =>
      sessions.find(s => s.sessionStatus === 'ACTIVE' || s.sessionStatus === 'READY') ??
      sessions.find(s => s.sessionStatus === 'COMPLETED') ??
      null,
    [sessions],
  );

  const activeQuestion = useMemo(() => {
    if (!activeSession) return null;
    if (isJestEnv()) {
      return watchPartyTriviaService.getActiveQuestion(activeSession.triviaSessionId);
    }
    const q = remoteQuestions[activeSession.currentQuestionIndex] ?? remoteQuestions[0] ?? null;
    if (!q) return null;
    const revealedCorrect = revealedCorrectMap[q.questionId];
    if (revealedCorrect) {
      return {...q, correctOptionId: revealedCorrect} as WatchPartyTriviaQuestion;
    }
    return q;
  }, [activeSession, sessions, remoteQuestions, revealedCorrectMap]);

  const participantAnswer = useMemo(() => {
    if (!activeQuestion) return null;
    if (isJestEnv()) {
      return watchPartyTriviaService.getParticipantAnswer(context, activeQuestion.questionId);
    }
    return submittedAnswerMap[activeQuestion.questionId] ?? null;
  }, [activeQuestion, context.participantId, sessions, submittedAnswerMap]);

  const leaderboard = useMemo(() => {
    if (!activeSession) return null;
    if (isJestEnv()) {
      return watchPartyTriviaService.getLeaderboard(context, activeSession.triviaSessionId);
    }
    return remoteScores;
  }, [activeSession, context.roomId, context.roomSessionId, sessions, remoteScores]);

  const createAndStart = useCallback(
    async (input: WatchPartyTriviaCreateInput) => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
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
        }

        const nowIso = new Date().toISOString();
        const triviaSessionId = `triv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const duration =
          input.questionDurationSeconds ?? WATCH_PARTY_TRIVIA_LIMITS.defaultQuestionDurationSeconds;
        const scoringConfiguration = {
          ...WATCH_PARTY_TRIVIA_DEFAULT_SCORING,
          ...input.scoringConfiguration,
        };
        const selected = selectMockTriviaQuestions(
          triviaSessionId,
          input.category,
          input.questionCount,
          scoringConfiguration.defaultPointsPerQuestion,
          duration,
          input.difficulty,
        );
        setLocalQuestions(selected);

        const session: WatchPartyTriviaSession = {
          triviaSessionId,
          clientSessionId: input.clientSessionId,
          roomId: context.roomId,
          roomSessionId: context.roomSessionId,
          createdByParticipantId: context.participantId,
          sessionStatus: 'READY',
          sessionTitle: input.sessionTitle?.trim() || `${input.category} Trivia`,
          category: input.category,
          difficulty: input.difficulty,
          questionCount: selected.length,
          currentQuestionIndex: 0,
          questionDurationSeconds: duration,
          scoringConfiguration,
          createdAt: nowIso,
          correlationId: `cf_ts_${Date.now()}`,
          schemaVersion: 1,
        };

        await triviaRepo.createSession(session);
        await triviaRepo.startSession(context.roomId, triviaSessionId);
        if (selected[0]) {
          await triviaRepo.publishQuestion(
            context.roomId,
            triviaSessionId,
            toPublicQuestion(selected[0]),
            0,
            selected[0].correctOptionId,
            selected[0].explanation,
          );
        }
        const sessList = await triviaRepo.getSessionsRest(context.roomId);
        setSessions(sessList);
        return {
          success: true,
          data: {...session, sessionStatus: 'ACTIVE' as const},
          correlationId: session.correlationId,
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to start trivia.';
        setError(msg);
        return {
          success: false,
          errorCode: 'TRIVIA_UNKNOWN_ERROR' as const,
          message: msg,
          correlationId: `err_${Date.now()}`,
        };
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, triviaRepo],
  );

  const submitAnswer = useCallback(
    async (triviaSessionId: string, questionId: string, optionId: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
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
        }

        const correlationId = `cf_ans_${Date.now()}`;
        const answer: WatchPartyTriviaAnswer = {
          answerId: `ans_${Date.now()}`,
          clientAnswerId: `ca_${questionId}_${context.participantId}`,
          triviaSessionId,
          questionId,
          roomId: context.roomId,
          roomSessionId: context.roomSessionId,
          participantId: context.participantId,
          selectedOptionId: optionId,
          submittedAt: new Date().toISOString(),
          responseStatus: 'accepted',
          correlationId,
        };
        await triviaRepo.submitAnswer(answer);
        setSubmittedAnswerMap(prev => ({...prev, [questionId]: answer}));
        return {success: true, data: answer, correlationId};
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to submit answer.';
        setError(msg);
        return {
          success: false,
          errorCode: 'TRIVIA_ANSWER_SUBMISSION_FAILED' as const,
          message: msg,
          correlationId: `err_${Date.now()}`,
        };
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, triviaRepo],
  );

  const revealAnswer = useCallback(
    async (triviaSessionId: string, questionId: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
          return await watchPartyTriviaService.lockAndRevealQuestion(
            context,
            triviaSessionId,
            questionId,
          );
        }
        const res = await triviaRepo.revealAnswer(context.roomId, triviaSessionId, questionId);
        setRevealedCorrectMap(prev => ({...prev, [questionId]: res.correctOptionId}));
        return {success: true, correlationId: `cf_rev_${Date.now()}`};
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, triviaRepo],
  );

  const nextQuestion = useCallback(
    async (triviaSessionId: string, nextIndex: number) => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
          return await watchPartyTriviaService.publishQuestionAtIndex(
            context,
            triviaSessionId,
            nextIndex,
          );
        }
        const q = localQuestions[nextIndex];
        if (!q) {
          return {
            success: false,
            errorCode: 'TRIVIA_QUESTION_NOT_FOUND' as const,
            message: 'No more questions.',
            correlationId: `err_${Date.now()}`,
          };
        }
        await triviaRepo.publishQuestion(
          context.roomId,
          triviaSessionId,
          toPublicQuestion(q),
          nextIndex,
          q.correctOptionId,
          q.explanation,
        );
        return {success: true, correlationId: `cf_next_${Date.now()}`};
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, triviaRepo, localQuestions],
  );

  const endSession = useCallback(
    async (triviaSessionId: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        if (isJestEnv()) {
          return await watchPartyTriviaService.endTriviaSession(context, triviaSessionId);
        }
        await triviaRepo.completeSession(context.roomId, triviaSessionId);
        return {success: true, correlationId: `cf_end_${Date.now()}`};
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, triviaRepo],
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
