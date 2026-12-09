/**
 * Watch Party Trivia Service (Day 6)
 * Manages trivia session lifecycle, question flow, protected answer validation,
 * idempotent submissions, scoring, leaderboard, and transport integration.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService} from '../../../../../analytics';
import {watchPartyApi} from '../../../services/watchPartyApi';
import {WatchPartyRoomLifecycleService} from '../../../services/watchPartyRoomLifecycleService';
import {WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS} from '../../constants/watchPartyEngagement.constants';
import {watchPartyEngagementMockTransport} from '../../services/watchPartyEngagementMockTransport';
import {canPerformWatchPartyEngagementAction} from '../../services/watchPartyEngagementPermissionService';
import {watchPartyEngagementService} from '../../services/watchPartyEngagementService';
import {
  WatchPartyEngagementContext,
  WatchPartyEngagementSettings,
} from '../../types/watchPartyEngagement.types';
import {
  WatchPartyEngagementEvent,
  WatchPartyEngagementEventType,
} from '../../types/watchPartyEngagementEvent.types';
import {
  WATCH_PARTY_TRIVIA_DEFAULT_SCORING,
  WATCH_PARTY_TRIVIA_LIMITS,
} from '../constants/watchPartyTrivia.constants';
import {selectMockTriviaQuestions} from '../mocks/watchPartyTrivia.mock';
import {
  WatchPartyTriviaAnswer,
  WatchPartyTriviaCreateInput,
  WatchPartyTriviaErrorCode,
  WatchPartyTriviaLeaderboard,
  WatchPartyTriviaOperationResult,
  WatchPartyTriviaPublicQuestion,
  WatchPartyTriviaQuestion,
  WatchPartyTriviaSession,
} from '../types/watchPartyTrivia.types';
import {
  canTransitionTriviaQuestionStatus,
  canTransitionTriviaSessionStatus,
  isQuestionDeadlinePassed,
  validateTriviaCreateInput,
} from '../utils/watchPartyTriviaValidation';
import {
  calculateTriviaLeaderboard,
  TriviaParticipantIdentity,
} from './watchPartyTriviaScoringService';

type TriviaListener = (sessions: WatchPartyTriviaSession[]) => void;

const makeCorrelationId = (prefix = 'trivia'): string =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const fail = <T>(
  errorCode: WatchPartyTriviaErrorCode,
  message: string,
  correlationId: string = makeCorrelationId(),
  retryable = false,
): WatchPartyTriviaOperationResult<T> => ({
  success: false,
  errorCode,
  message,
  retryable,
  correlationId,
});

const ok = <T>(
  data: T,
  correlationId: string = makeCorrelationId(),
): WatchPartyTriviaOperationResult<T> => ({
  success: true,
  data,
  correlationId,
});

const getRoomSessionKey = (roomId: string, roomSessionId: string): string =>
  `${roomId}::${roomSessionId}`;

export const toPublicQuestion = (
  q: WatchPartyTriviaQuestion,
): WatchPartyTriviaPublicQuestion => ({
  questionId: q.questionId,
  triviaSessionId: q.triviaSessionId,
  questionText: q.questionText,
  questionType: q.questionType,
  options: q.options,
  category: q.category,
  difficulty: q.difficulty,
  displayOrder: q.displayOrder,
  points: q.points,
  timeLimitSeconds: q.timeLimitSeconds,
  questionStatus: q.questionStatus,
  publishedAt: q.publishedAt,
  deadlineAt: q.deadlineAt,
});

class WatchPartyTriviaService {
  private sessionsByRoom = new Map<string, Map<string, WatchPartyTriviaSession>>();
  private questionsBySession = new Map<string, WatchPartyTriviaQuestion[]>();
  private answersByQuestion = new Map<string, Map<string, WatchPartyTriviaAnswer>>();
  private participantsByRoom = new Map<string, Map<string, TriviaParticipantIdentity>>();
  private listeners = new Map<string, Set<TriviaListener>>();
  private transportUnsubs = new Map<string, () => void>();
  private nowProvider: () => number = () => Date.now();

  setNowProvider(provider: () => number): void {
    this.nowProvider = provider;
  }

  resetForTests(): void {
    this.sessionsByRoom.clear();
    this.questionsBySession.clear();
    this.answersByQuestion.clear();
    this.participantsByRoom.clear();
    this.listeners.clear();
    this.transportUnsubs.forEach(unsub => unsub());
    this.transportUnsubs.clear();
    this.nowProvider = () => Date.now();
  }

  private getSettings(context: WatchPartyEngagementContext): WatchPartyEngagementSettings {
    return (
      watchPartyEngagementService.getSettings(context) ??
      WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS
    );
  }

  private async validateRoomAndPermission(
    context: WatchPartyEngagementContext,
    action: 'start_trivia' | 'control_trivia' | 'submit_trivia_answer',
    correlationId: string,
  ): Promise<WatchPartyTriviaOperationResult<true>> {
    if (!context.roomId || !context.participantId || !context.isAuthenticated) {
      return fail('TRIVIA_ROOM_INVALID', 'Invalid room or participant context.', correlationId);
    }
    const [roomRes, participantsRes] = await Promise.all([
      watchPartyApi.getRoomDetails(context.roomId),
      watchPartyApi.getParticipants(context.roomId),
    ]);
    const room = roomRes?.data;
    if (!room) {
      return fail('TRIVIA_ROOM_INVALID', 'Watch Party room not found.', correlationId);
    }
    if (!WatchPartyRoomLifecycleService.isRoomActive(room)) {
      return fail('TRIVIA_ROOM_INVALID', 'Watch Party room is closed or expired.', correlationId);
    }
    if (context.roomSessionId !== `session_${room.id}`) {
      return fail('TRIVIA_SESSION_MISMATCH', 'Room session is invalid.', correlationId);
    }

    const participants = participantsRes?.data ?? [];
    const key = getRoomSessionKey(context.roomId, context.roomSessionId);
    const pMap = this.participantsByRoom.get(key) ?? new Map<string, TriviaParticipantIdentity>();
    participants.forEach(p =>
      pMap.set(p.id, {participantId: p.id, displayName: p.displayName}),
    );
    this.participantsByRoom.set(key, pMap);

    const participant = participants.find(p => p.id === context.participantId) ?? null;
    const settings = this.getSettings(context);
    if (!settings.triviaEnabled) {
      return fail('TRIVIA_DISABLED', 'Trivia is disabled in this Watch Party.', correlationId);
    }

    const allowed = canPerformWatchPartyEngagementAction(action, {
      room,
      participant,
      context,
      settings,
    });
    if (!allowed) {
      return fail(
        'TRIVIA_PERMISSION_DENIED',
        'You do not have permission to perform this trivia action.',
        correlationId,
      );
    }

    return ok(true, correlationId);
  }

  private getRoomSessionsMap(
    roomId: string,
    roomSessionId: string,
  ): Map<string, WatchPartyTriviaSession> {
    const key = getRoomSessionKey(roomId, roomSessionId);
    let map = this.sessionsByRoom.get(key);
    if (!map) {
      map = new Map<string, WatchPartyTriviaSession>();
      this.sessionsByRoom.set(key, map);
    }
    return map;
  }

  private listSessions(roomId: string, roomSessionId: string): WatchPartyTriviaSession[] {
    return Array.from(this.getRoomSessionsMap(roomId, roomSessionId).values()).sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }

  private notifyListeners(roomId: string, roomSessionId: string): void {
    const key = getRoomSessionKey(roomId, roomSessionId);
    const set = this.listeners.get(key);
    if (!set || set.size === 0) {
      return;
    }
    const sessions = this.listSessions(roomId, roomSessionId);
    set.forEach(cb => cb(sessions));
  }

  private emitTriviaEvent(
    context: WatchPartyEngagementContext,
    eventType: WatchPartyEngagementEventType,
    payload: unknown,
    correlationId: string,
  ): void {
    const event: WatchPartyEngagementEvent = {
      eventId: `evt_${eventType}_${this.nowProvider()}_${Math.random().toString(36).slice(2, 7)}`,
      eventType,
      feature: 'trivia',
      roomId: context.roomId,
      roomSessionId: context.roomSessionId,
      participantId: context.participantId,
      eventTimestamp: new Date(this.nowProvider()).toISOString(),
      correlationId,
      schemaVersion: 1,
      source: 'mock',
      payload,
    };
    watchPartyEngagementMockTransport.publish(event);
  }

  private trackTriviaAnalytics(eventName: string, params: Record<string, unknown>): void {
    analyticsService.track(eventName as any, params).catch(() => {});
  }

  subscribe(
    context: WatchPartyEngagementContext,
    listener: TriviaListener,
  ): () => void {
    const key = getRoomSessionKey(context.roomId, context.roomSessionId);
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set<TriviaListener>();
      this.listeners.set(key, set);
    }
    set.add(listener);

    if (!this.transportUnsubs.has(key)) {
      const subId = watchPartyEngagementMockTransport.subscribe(
        context.roomId,
        (event: WatchPartyEngagementEvent) => {
          if (
            event.feature === 'trivia' &&
            event.roomId === context.roomId &&
            event.roomSessionId === context.roomSessionId
          ) {
            this.notifyListeners(context.roomId, context.roomSessionId);
          }
        },
      );
      this.transportUnsubs.set(key, () => watchPartyEngagementMockTransport.unsubscribe(subId));
    }

    listener(this.listSessions(context.roomId, context.roomSessionId));

    return () => {
      const current = this.listeners.get(key);
      if (current) {
        current.delete(listener);
        if (current.size === 0) {
          this.listeners.delete(key);
          const unsub = this.transportUnsubs.get(key);
          if (unsub) {
            unsub();
            this.transportUnsubs.delete(key);
          }
        }
      }
    };
  }

  async createTriviaSession(
    context: WatchPartyEngagementContext,
    input: WatchPartyTriviaCreateInput,
  ): Promise<WatchPartyTriviaOperationResult<WatchPartyTriviaSession>> {
    const correlationId = makeCorrelationId('trivia_create');
    const check = await this.validateRoomAndPermission(context, 'start_trivia', correlationId);
    if (!check.success) {
      return fail(check.errorCode!, check.message!, correlationId);
    }

    const settings = this.getSettings(context);
    const validationErr = validateTriviaCreateInput(input, settings.maximumTriviaQuestions);
    if (validationErr) {
      return fail('TRIVIA_QUESTION_INVALID', validationErr, correlationId);
    }

    const nowMs = this.nowProvider();
    const nowIso = new Date(nowMs).toISOString();
    const triviaSessionId = `triv_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
    const duration =
      input.questionDurationSeconds ?? WATCH_PARTY_TRIVIA_LIMITS.defaultQuestionDurationSeconds;
    const scoringConfiguration = {
      ...WATCH_PARTY_TRIVIA_DEFAULT_SCORING,
      ...input.scoringConfiguration,
    };

    const questions = selectMockTriviaQuestions(
      triviaSessionId,
      input.category,
      input.questionCount,
      scoringConfiguration.defaultPointsPerQuestion,
      duration,
      input.difficulty,
    );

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
      questionCount: questions.length,
      currentQuestionIndex: 0,
      questionDurationSeconds: duration,
      scoringConfiguration,
      createdAt: nowIso,
      correlationId,
      schemaVersion: 1,
    };

    this.getRoomSessionsMap(context.roomId, context.roomSessionId).set(triviaSessionId, session);
    this.questionsBySession.set(triviaSessionId, questions);

    this.emitTriviaEvent(context, 'trivia_session_created', session, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackTriviaAnalytics('watch_party_trivia_session_created', {
      session_id: triviaSessionId,
      category: input.category,
      question_count: questions.length,
      role: context.participantRole,
    });

    return ok(session, correlationId);
  }

  async startTriviaSession(
    context: WatchPartyEngagementContext,
    triviaSessionId: string,
  ): Promise<WatchPartyTriviaOperationResult<WatchPartyTriviaSession>> {
    const correlationId = makeCorrelationId('trivia_start');
    const check = await this.validateRoomAndPermission(context, 'start_trivia', correlationId);
    if (!check.success) {
      return fail(check.errorCode!, check.message!, correlationId);
    }

    const sessions = this.getRoomSessionsMap(context.roomId, context.roomSessionId);
    const session = sessions.get(triviaSessionId);
    if (!session) {
      return fail('TRIVIA_SESSION_NOT_FOUND', 'Trivia session not found.', correlationId);
    }
    if (session.sessionStatus === 'ACTIVE') {
      return ok(session, correlationId);
    }
    if (!canTransitionTriviaSessionStatus(session.sessionStatus, 'ACTIVE')) {
      return fail(
        'TRIVIA_SESSION_ALREADY_COMPLETED',
        `Cannot start trivia from ${session.sessionStatus} state.`,
        correlationId,
      );
    }

    const updated: WatchPartyTriviaSession = {
      ...session,
      sessionStatus: 'ACTIVE',
      startedAt: new Date(this.nowProvider()).toISOString(),
    };
    sessions.set(triviaSessionId, updated);
    this.emitTriviaEvent(context, 'trivia_started', updated, correlationId);
    this.trackTriviaAnalytics('watch_party_trivia_session_started', {
      session_id: triviaSessionId,
      role: context.participantRole,
    });

    // Publish first question automatically
    await this.publishQuestionAtIndex(context, triviaSessionId, 0);
    this.notifyListeners(context.roomId, context.roomSessionId);

    return ok(sessions.get(triviaSessionId)!, correlationId);
  }

  async publishQuestionAtIndex(
    context: WatchPartyEngagementContext,
    triviaSessionId: string,
    index: number,
  ): Promise<WatchPartyTriviaOperationResult<WatchPartyTriviaPublicQuestion>> {
    const correlationId = makeCorrelationId('trivia_qpub');
    const check = await this.validateRoomAndPermission(context, 'control_trivia', correlationId);
    if (!check.success) {
      return fail(check.errorCode!, check.message!, correlationId);
    }

    const sessions = this.getRoomSessionsMap(context.roomId, context.roomSessionId);
    const session = sessions.get(triviaSessionId);
    if (!session || session.sessionStatus !== 'ACTIVE') {
      return fail('TRIVIA_SESSION_INVALID', 'Trivia session is not active.', correlationId);
    }

    const questions = this.questionsBySession.get(triviaSessionId) ?? [];
    const target = questions[index];
    if (!target) {
      return fail('TRIVIA_QUESTION_NOT_FOUND', 'Question not found.', correlationId);
    }

    if (target.questionStatus === 'ANSWERING') {
      return ok(toPublicQuestion(target), correlationId);
    }

    if (!canTransitionTriviaQuestionStatus(target.questionStatus, 'ANSWERING')) {
      return fail('TRIVIA_QUESTION_INVALID', 'Question cannot be published.', correlationId);
    }

    const nowMs = this.nowProvider();
    const updatedQ: WatchPartyTriviaQuestion = {
      ...target,
      questionStatus: 'ANSWERING',
      publishedAt: new Date(nowMs).toISOString(),
      deadlineAt: new Date(nowMs + target.timeLimitSeconds * 1000).toISOString(),
    };
    questions[index] = updatedQ;
    sessions.set(triviaSessionId, {...session, currentQuestionIndex: index});

    const publicQ = toPublicQuestion(updatedQ);
    this.emitTriviaEvent(context, 'trivia_question_published', publicQ, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackTriviaAnalytics('watch_party_trivia_question_published', {
      session_id: triviaSessionId,
      question_id: updatedQ.questionId,
      role: context.participantRole,
    });

    return ok(publicQ, correlationId);
  }

  async submitTriviaAnswer(
    context: WatchPartyEngagementContext,
    triviaSessionId: string,
    questionId: string,
    selectedOptionId: string,
    clientAnswerId?: string,
  ): Promise<WatchPartyTriviaOperationResult<WatchPartyTriviaAnswer>> {
    const correlationId = makeCorrelationId('trivia_ans');
    const check = await this.validateRoomAndPermission(
      context,
      'submit_trivia_answer',
      correlationId,
    );
    if (!check.success) {
      return fail(check.errorCode!, check.message!, correlationId);
    }

    const session = this.getRoomSessionsMap(context.roomId, context.roomSessionId).get(
      triviaSessionId,
    );
    if (!session || session.sessionStatus !== 'ACTIVE') {
      return fail('TRIVIA_SESSION_INVALID', 'Trivia session is not active.', correlationId);
    }

    const questions = this.questionsBySession.get(triviaSessionId) ?? [];
    const question = questions.find(q => q.questionId === questionId);
    if (!question) {
      return fail('TRIVIA_QUESTION_NOT_FOUND', 'Question not found.', correlationId);
    }

    if (isQuestionDeadlinePassed(question, this.nowProvider())) {
      return fail('TRIVIA_QUESTION_EXPIRED', 'Question deadline has passed.', correlationId);
    }

    if (question.questionStatus !== 'ANSWERING') {
      return fail('TRIVIA_QUESTION_NOT_ACTIVE', 'Question is not accepting answers.', correlationId);
    }

    const validOption = question.options.some(o => o.optionId === selectedOptionId);
    if (!validOption) {
      return fail('TRIVIA_INVALID_OPTION', 'Selected option is invalid.', correlationId);
    }

    let qAnswers = this.answersByQuestion.get(questionId);
    if (!qAnswers) {
      qAnswers = new Map<string, WatchPartyTriviaAnswer>();
      this.answersByQuestion.set(questionId, qAnswers);
    }

    const existing = qAnswers.get(context.participantId);
    const nowIso = new Date(this.nowProvider()).toISOString();
    const isCorrect = selectedOptionId === question.correctOptionId;
    const pointsAwarded = isCorrect ? question.points : 0;

    if (existing) {
      if (clientAnswerId && existing.clientAnswerId === clientAnswerId) {
        return ok(existing, correlationId);
      }
      if (!session.scoringConfiguration.allowAnswerChanges) {
        return fail(
          'TRIVIA_ANSWER_ALREADY_SUBMITTED',
          'You have already submitted an answer for this question.',
          correlationId,
        );
      }
      const updatedAnswer: WatchPartyTriviaAnswer = {
        ...existing,
        selectedOptionId,
        updatedAt: nowIso,
        isCorrect,
        pointsAwarded,
        correlationId,
      };
      qAnswers.set(context.participantId, updatedAnswer);
      this.emitTriviaEvent(
        context,
        'trivia_answer_submitted',
        {triviaSessionId, questionId, participantId: context.participantId},
        correlationId,
      );
      this.notifyListeners(context.roomId, context.roomSessionId);
      return ok(updatedAnswer, correlationId);
    }

    const answer: WatchPartyTriviaAnswer = {
      answerId: `ans_${this.nowProvider()}_${Math.random().toString(36).slice(2, 7)}`,
      clientAnswerId,
      triviaSessionId,
      questionId,
      roomId: context.roomId,
      roomSessionId: context.roomSessionId,
      participantId: context.participantId,
      selectedOptionId,
      submittedAt: nowIso,
      isCorrect,
      pointsAwarded,
      responseStatus: 'accepted',
      correlationId,
    };

    qAnswers.set(context.participantId, answer);
    this.emitTriviaEvent(
      context,
      'trivia_answer_submitted',
      {triviaSessionId, questionId, participantId: context.participantId},
      correlationId,
    );
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackTriviaAnalytics('watch_party_trivia_answer_submitted', {
      session_id: triviaSessionId,
      question_id: questionId,
      role: context.participantRole,
    });

    return ok(answer, correlationId);
  }

  async lockAndRevealQuestion(
    context: WatchPartyEngagementContext,
    triviaSessionId: string,
    questionId: string,
  ): Promise<WatchPartyTriviaOperationResult<WatchPartyTriviaQuestion>> {
    const correlationId = makeCorrelationId('trivia_reveal');
    const check = await this.validateRoomAndPermission(context, 'control_trivia', correlationId);
    if (!check.success) {
      return fail(check.errorCode!, check.message!, correlationId);
    }

    const questions = this.questionsBySession.get(triviaSessionId) ?? [];
    const idx = questions.findIndex(q => q.questionId === questionId);
    if (idx === -1) {
      return fail('TRIVIA_QUESTION_NOT_FOUND', 'Question not found.', correlationId);
    }

    const q = questions[idx];
    const nowIso = new Date(this.nowProvider()).toISOString();
    const revealed: WatchPartyTriviaQuestion = {
      ...q,
      questionStatus: 'REVEALED',
      lockedAt: q.lockedAt ?? nowIso,
      revealedAt: nowIso,
    };
    questions[idx] = revealed;

    this.emitTriviaEvent(context, 'trivia_answer_revealed', revealed, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackTriviaAnalytics('watch_party_trivia_question_completed', {
      session_id: triviaSessionId,
      question_id: questionId,
      role: context.participantRole,
    });

    return ok(revealed, correlationId);
  }

  async endTriviaSession(
    context: WatchPartyEngagementContext,
    triviaSessionId: string,
  ): Promise<WatchPartyTriviaOperationResult<WatchPartyTriviaSession>> {
    const correlationId = makeCorrelationId('trivia_end');
    const check = await this.validateRoomAndPermission(context, 'control_trivia', correlationId);
    if (!check.success) {
      return fail(check.errorCode!, check.message!, correlationId);
    }

    const sessions = this.getRoomSessionsMap(context.roomId, context.roomSessionId);
    const session = sessions.get(triviaSessionId);
    if (!session) {
      return fail('TRIVIA_SESSION_NOT_FOUND', 'Trivia session not found.', correlationId);
    }
    if (session.sessionStatus === 'COMPLETED') {
      return ok(session, correlationId);
    }
    if (!canTransitionTriviaSessionStatus(session.sessionStatus, 'COMPLETED')) {
      return fail('TRIVIA_SESSION_INVALID', 'Cannot complete trivia session.', correlationId);
    }

    const completed: WatchPartyTriviaSession = {
      ...session,
      sessionStatus: 'COMPLETED',
      endedAt: new Date(this.nowProvider()).toISOString(),
    };
    sessions.set(triviaSessionId, completed);
    this.emitTriviaEvent(context, 'trivia_session_completed', completed, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackTriviaAnalytics('watch_party_trivia_session_completed', {
      session_id: triviaSessionId,
      role: context.participantRole,
    });

    return ok(completed, correlationId);
  }

  getActiveQuestion(
    triviaSessionId: string,
  ): WatchPartyTriviaPublicQuestion | WatchPartyTriviaQuestion | null {
    const questions = this.questionsBySession.get(triviaSessionId) ?? [];
    const active =
      questions.find(q => q.questionStatus === 'ANSWERING' || q.questionStatus === 'REVEALED') ??
      null;
    if (!active) {
      return null;
    }
    return active.questionStatus === 'REVEALED' ? active : toPublicQuestion(active);
  }

  getParticipantAnswer(
    context: WatchPartyEngagementContext,
    questionId: string,
  ): WatchPartyTriviaAnswer | null {
    return this.answersByQuestion.get(questionId)?.get(context.participantId) ?? null;
  }

  getLeaderboard(
    context: WatchPartyEngagementContext,
    triviaSessionId: string,
  ): WatchPartyTriviaLeaderboard | null {
    const session = this.getRoomSessionsMap(context.roomId, context.roomSessionId).get(
      triviaSessionId,
    );
    if (!session) {
      return null;
    }
    const questions = this.questionsBySession.get(triviaSessionId) ?? [];
    const answers: WatchPartyTriviaAnswer[] = [];
    questions.forEach(q => {
      const qMap = this.answersByQuestion.get(q.questionId);
      if (qMap) {
        qMap.forEach(a => answers.push(a));
      }
    });

    const key = getRoomSessionKey(context.roomId, context.roomSessionId);
    const participants = Array.from(this.participantsByRoom.get(key)?.values() ?? []);
    return calculateTriviaLeaderboard(
      session,
      questions,
      answers,
      participants,
      new Date(this.nowProvider()).toISOString(),
    );
  }

  cleanupSession(roomId: string, roomSessionId: string): void {
    const key = getRoomSessionKey(roomId, roomSessionId);
    const unsub = this.transportUnsubs.get(key);
    if (unsub) {
      unsub();
      this.transportUnsubs.delete(key);
    }
    this.listeners.delete(key);
    this.sessionsByRoom.delete(key);
    this.participantsByRoom.delete(key);
  }
}

export const watchPartyTriviaService = new WatchPartyTriviaService();
