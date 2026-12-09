/**
 * Watch Party Poll Service (Day 5)
 * Manages poll creation, lifecycle transitions, voting, idempotency,
 * room/session/profile isolation, and deterministic mock persistence.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService} from '../../../../../analytics';
import {watchPartyApi} from '../../../services/watchPartyApi';
import {WatchPartyRoomLifecycleService} from '../../../services/watchPartyRoomLifecycleService';
import {WatchPartyEngagementContext, WatchPartyEngagementSettings} from '../../types/watchPartyEngagement.types';
import {WatchPartyEngagementEvent, WatchPartyEngagementEventType} from '../../types/watchPartyEngagementEvent.types';
import {watchPartyEngagementMockTransport} from '../../services/watchPartyEngagementMockTransport';
import {canPerformWatchPartyEngagementAction} from '../../services/watchPartyEngagementPermissionService';
import {watchPartyEngagementService} from '../../services/watchPartyEngagementService';
import {WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS} from '../../constants/watchPartyEngagement.constants';
import {WATCH_PARTY_POLL_LIMITS} from '../constants/watchPartyPoll.constants';
import {
  WatchPartyPoll,
  WatchPartyPollCreateInput,
  WatchPartyPollErrorCode,
  WatchPartyPollOperationResult,
  WatchPartyPollOption,
  WatchPartyPollResults,
  WatchPartyPollVote,
} from '../types/watchPartyPoll.types';
import {
  canTransitionPollStatus,
  isPollExpiredAt,
  normalizePollText,
  validatePollCreateInput,
} from '../utils/watchPartyPollValidation';
import {calculatePollResults, canViewPollResults} from './watchPartyPollResultsService';

type PollListener = (polls: WatchPartyPoll[]) => void;

const makeCorrelationId = (prefix = 'poll'): string =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const fail = <T>(
  errorCode: WatchPartyPollErrorCode,
  message: string,
  correlationId: string = makeCorrelationId(),
  retryable = false,
): WatchPartyPollOperationResult<T> => ({
  success: false,
  errorCode,
  message,
  retryable,
  correlationId,
});

const ok = <T>(
  data: T,
  correlationId: string = makeCorrelationId(),
): WatchPartyPollOperationResult<T> => ({
  success: true,
  data,
  correlationId,
});

const getRoomSessionKey = (roomId: string, roomSessionId: string): string =>
  `${roomId}::${roomSessionId}`;

class WatchPartyPollService {
  private pollsBySession = new Map<string, Map<string, WatchPartyPoll>>();
  private votesByPoll = new Map<string, Map<string, WatchPartyPollVote>>();
  private clientPollIndex = new Map<string, string>();
  private listeners = new Map<string, Set<PollListener>>();
  private transportUnsubscribes = new Map<string, () => void>();
  private nowProvider: () => number = () => Date.now();

  setNowProvider(provider: () => number): void {
    this.nowProvider = provider;
  }

  resetForTests(): void {
    this.pollsBySession.clear();
    this.votesByPoll.clear();
    this.clientPollIndex.clear();
    this.listeners.clear();
    this.transportUnsubscribes.forEach(unsub => unsub());
    this.transportUnsubscribes.clear();
    this.nowProvider = () => Date.now();
  }

  private getSettings(context: WatchPartyEngagementContext): WatchPartyEngagementSettings {
    return (
      watchPartyEngagementService.getSettings(context) ??
      WATCH_PARTY_ENGAGEMENT_DEFAULT_SETTINGS
    );
  }

  private async validateRoomSession(
    context: WatchPartyEngagementContext,
    correlationId: string,
  ): Promise<WatchPartyPollOperationResult<true>> {
    if (!context.roomId || !context.participantId || !context.isAuthenticated) {
      return fail('POLL_ROOM_INVALID', 'Invalid room or participant context.', correlationId);
    }
    const roomRes = await watchPartyApi.getRoomDetails(context.roomId);
    const room = roomRes?.data;
    if (!room) {
      return fail('POLL_ROOM_INVALID', 'Watch Party room not found.', correlationId);
    }
    if (!WatchPartyRoomLifecycleService.isRoomActive(room)) {
      return fail('POLL_ROOM_INVALID', 'Watch Party room is closed or expired.', correlationId);
    }
    if (context.roomSessionId !== `session_${room.id}`) {
      return fail('POLL_SESSION_INVALID', 'Room session is invalid or expired.', correlationId);
    }
    return ok(true, correlationId);
  }

  private getSessionPollsMap(roomId: string, roomSessionId: string): Map<string, WatchPartyPoll> {
    const key = getRoomSessionKey(roomId, roomSessionId);
    let map = this.pollsBySession.get(key);
    if (!map) {
      map = new Map<string, WatchPartyPoll>();
      this.pollsBySession.set(key, map);
    }
    return map;
  }

  private getPollVotesMap(pollId: string): Map<string, WatchPartyPollVote> {
    let map = this.votesByPoll.get(pollId);
    if (!map) {
      map = new Map<string, WatchPartyPollVote>();
      this.votesByPoll.set(pollId, map);
    }
    return map;
  }

  private notifyListeners(roomId: string, roomSessionId: string): void {
    const key = getRoomSessionKey(roomId, roomSessionId);
    const set = this.listeners.get(key);
    if (!set || set.size === 0) {
      return;
    }
    const polls = this.listPolls(roomId, roomSessionId);
    set.forEach(cb => cb(polls));
  }

  private listPolls(roomId: string, roomSessionId: string): WatchPartyPoll[] {
    const map = this.getSessionPollsMap(roomId, roomSessionId);
    return Array.from(map.values()).sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }

  private emitPollEvent(
    context: WatchPartyEngagementContext,
    eventType: WatchPartyEngagementEventType,
    payload: unknown,
    correlationId: string,
  ): void {
    const event: WatchPartyEngagementEvent = {
      eventId: `evt_${eventType}_${this.nowProvider()}_${Math.random().toString(36).slice(2, 7)}`,
      eventType,
      feature: 'polls',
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

  private trackPollAnalytics(eventName: string, params: Record<string, unknown>): void {
    analyticsService.track(eventName as any, params).catch(() => {});
  }

  subscribe(
    context: WatchPartyEngagementContext,
    listener: PollListener,
  ): () => void {
    const key = getRoomSessionKey(context.roomId, context.roomSessionId);
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set<PollListener>();
      this.listeners.set(key, set);
    }
    set.add(listener);

    if (!this.transportUnsubscribes.has(key)) {
      const subId = watchPartyEngagementMockTransport.subscribe(
        context.roomId,
        (event: WatchPartyEngagementEvent) => this.handleIncomingEvent(context, event),
      );
      this.transportUnsubscribes.set(key, () => watchPartyEngagementMockTransport.unsubscribe(subId));
    }

    listener(this.listPolls(context.roomId, context.roomSessionId));

    return () => {
      const current = this.listeners.get(key);
      if (current) {
        current.delete(listener);
        if (current.size === 0) {
          this.listeners.delete(key);
          const unsub = this.transportUnsubscribes.get(key);
          if (unsub) {
            unsub();
            this.transportUnsubscribes.delete(key);
          }
        }
      }
    };
  }

  private handleIncomingEvent(
    context: WatchPartyEngagementContext,
    event: WatchPartyEngagementEvent,
  ): void {
    if (event.feature !== 'polls') {
      return;
    }
    if (event.roomId !== context.roomId || event.roomSessionId !== context.roomSessionId) {
      return;
    }
    const sessionPolls = this.getSessionPollsMap(event.roomId, event.roomSessionId);

    if (
      event.eventType === 'poll_created' ||
      event.eventType === 'poll_published' ||
      event.eventType === 'poll_closed' ||
      event.eventType === 'poll_expired' ||
      event.eventType === 'poll_canceled'
    ) {
      const incoming = event.payload as WatchPartyPoll | undefined;
      if (!incoming || !incoming.pollId) {
        return;
      }
      const existing = sessionPolls.get(incoming.pollId);
      if (!existing) {
        sessionPolls.set(incoming.pollId, incoming);
        this.notifyListeners(event.roomId, event.roomSessionId);
      } else if (
        existing.pollStatus !== incoming.pollStatus &&
        canTransitionPollStatus(existing.pollStatus, incoming.pollStatus)
      ) {
        sessionPolls.set(incoming.pollId, incoming);
        this.notifyListeners(event.roomId, event.roomSessionId);
      }
      return;
    }

    if (event.eventType === 'poll_vote_submitted' || event.eventType === 'poll_vote_updated') {
      const vote = event.payload as WatchPartyPollVote | undefined;
      if (!vote || !vote.pollId || !vote.participantId || !vote.optionId) {
        return;
      }
      const poll = sessionPolls.get(vote.pollId);
      if (!poll || poll.pollStatus !== 'ACTIVE') {
        return;
      }
      const votesMap = this.getPollVotesMap(poll.pollId);
      const existingVote = votesMap.get(vote.participantId);
      if (existingVote && existingVote.voteId === vote.voteId && existingVote.optionId === vote.optionId) {
        return;
      }
      votesMap.set(vote.participantId, vote);
      poll.totalVoteCount = votesMap.size;
      sessionPolls.set(poll.pollId, {...poll});
      this.notifyListeners(event.roomId, event.roomSessionId);
    }
  }

  async createPoll(
    context: WatchPartyEngagementContext,
    input: WatchPartyPollCreateInput,
  ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> {
    const correlationId = makeCorrelationId('poll_create');
    const sessionCheck = await this.validateRoomSession(context, correlationId);
    if (!sessionCheck.success) {
      return fail(sessionCheck.errorCode!, sessionCheck.message!, correlationId);
    }

    const settings = this.getSettings(context);
    if (!settings.pollsEnabled) {
      return fail('POLL_DISABLED', 'Polls are disabled in this Watch Party.', correlationId);
    }

    const [roomRes, participantsRes] = await Promise.all([
      watchPartyApi.getRoomDetails(context.roomId),
      watchPartyApi.getParticipants(context.roomId),
    ]);
    const room = roomRes?.data!;
    const participant =
      participantsRes?.data?.find((p: {id: string}) => p.id === context.participantId) ?? null;
    const allowed = canPerformWatchPartyEngagementAction('create_poll', {
      room,
      participant,
      context,
      settings,
    });
    if (!allowed) {
      this.trackPollAnalytics('watch_party_poll_creation_failed', {
        role: context.participantRole,
        error_category: 'POLL_PERMISSION_DENIED',
      });
      return fail('POLL_PERMISSION_DENIED', 'You do not have permission to create polls.', correlationId);
    }

    if (input.clientPollId) {
      const existingId = this.clientPollIndex.get(
        `${getRoomSessionKey(context.roomId, context.roomSessionId)}::${input.clientPollId}`,
      );
      if (existingId) {
        const existing = this.getSessionPollsMap(context.roomId, context.roomSessionId).get(existingId);
        if (existing) {
          return ok(existing, correlationId);
        }
      }
    }

    const validationError = validatePollCreateInput(input, settings.maximumPollOptions);
    if (validationError) {
      this.trackPollAnalytics('watch_party_poll_creation_failed', {
        role: context.participantRole,
        error_category: 'POLL_VALIDATION_FAILED',
      });
      return fail('POLL_VALIDATION_FAILED', validationError, correlationId);
    }

    const nowMs = this.nowProvider();
    const nowIso = new Date(nowMs).toISOString();
    const pollId = `poll_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;

    const options: WatchPartyPollOption[] = input.options.map((o, idx) => ({
      optionId: o.optionId || `opt_${pollId}_${idx + 1}`,
      optionText: normalizePollText(o.optionText),
      displayOrder: o.displayOrder ?? idx,
    }));

    const poll: WatchPartyPoll = {
      pollId,
      clientPollId: input.clientPollId,
      roomId: context.roomId,
      roomSessionId: context.roomSessionId,
      createdByParticipantId: context.participantId,
      createdByRole: context.participantRole,
      question: normalizePollText(input.question),
      options,
      pollStatus: 'DRAFT',
      createdAt: nowIso,
      expiresAt: input.durationSeconds
        ? new Date(nowMs + input.durationSeconds * 1000).toISOString()
        : undefined,
      totalVoteCount: 0,
      resultsVisibility: input.resultsVisibility ?? 'AFTER_CLOSE',
      votePolicy: settings.allowVoteChanges ? 'ALLOW_CHANGE' : 'SINGLE_VOTE',
      correlationId,
      schemaVersion: 1,
    };

    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    sessionPolls.set(pollId, poll);
    if (input.clientPollId) {
      this.clientPollIndex.set(
        `${getRoomSessionKey(context.roomId, context.roomSessionId)}::${input.clientPollId}`,
        pollId,
      );
    }

    this.emitPollEvent(context, 'poll_created', poll, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackPollAnalytics('watch_party_poll_created', {
      role: context.participantRole,
      poll_id: pollId,
      option_count: options.length,
    });

    return ok(poll, correlationId);
  }

  async publishPoll(
    context: WatchPartyEngagementContext,
    pollId: string,
  ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> {
    const correlationId = makeCorrelationId('poll_publish');
    const sessionCheck = await this.validateRoomSession(context, correlationId);
    if (!sessionCheck.success) {
      return fail(sessionCheck.errorCode!, sessionCheck.message!, correlationId);
    }

    const settings = this.getSettings(context);
    if (!settings.pollsEnabled) {
      return fail('POLL_DISABLED', 'Polls are disabled in this Watch Party.', correlationId);
    }

    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    const poll = sessionPolls.get(pollId);
    if (!poll) {
      return fail('POLL_NOT_FOUND', 'Poll not found.', correlationId);
    }

    if (poll.pollStatus === 'ACTIVE') {
      return ok(poll, correlationId);
    }

    if (!canTransitionPollStatus(poll.pollStatus, 'ACTIVE')) {
      return fail('POLL_ALREADY_PUBLISHED', `Cannot publish poll from ${poll.pollStatus} state.`, correlationId);
    }

    const activeCount = Array.from(sessionPolls.values()).filter(p => p.pollStatus === 'ACTIVE').length;
    if (activeCount >= settings.maximumActivePolls) {
      return fail(
        'POLL_ACTIVE_LIMIT_REACHED',
        `Maximum active polls (${settings.maximumActivePolls}) reached.`,
        correlationId,
      );
    }

    const updated: WatchPartyPoll = {
      ...poll,
      pollStatus: 'ACTIVE',
      publishedAt: new Date(this.nowProvider()).toISOString(),
    };
    sessionPolls.set(pollId, updated);
    this.emitPollEvent(context, 'poll_published', updated, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackPollAnalytics('watch_party_poll_published', {
      role: context.participantRole,
      poll_id: pollId,
      option_count: updated.options.length,
    });

    return ok(updated, correlationId);
  }

  async submitPollVote(
    context: WatchPartyEngagementContext,
    pollId: string,
    optionId: string,
    clientVoteId?: string,
  ): Promise<WatchPartyPollOperationResult<WatchPartyPollVote>> {
    const correlationId = makeCorrelationId('poll_vote');
    const sessionCheck = await this.validateRoomSession(context, correlationId);
    if (!sessionCheck.success) {
      return fail(sessionCheck.errorCode!, sessionCheck.message!, correlationId);
    }

    const settings = this.getSettings(context);
    if (!settings.pollsEnabled) {
      return fail('POLL_DISABLED', 'Polls are disabled.', correlationId);
    }

    const [roomRes, participantsRes] = await Promise.all([
      watchPartyApi.getRoomDetails(context.roomId),
      watchPartyApi.getParticipants(context.roomId),
    ]);
    const room = roomRes?.data!;
    const participant =
      participantsRes?.data?.find((p: {id: string}) => p.id === context.participantId) ?? null;
    if (
      !canPerformWatchPartyEngagementAction('vote_in_poll', {
        room,
        participant,
        context,
        settings,
      })
    ) {
      return fail('POLL_PERMISSION_DENIED', 'You are not allowed to vote in polls.', correlationId);
    }

    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    const poll = sessionPolls.get(pollId);
    if (!poll) {
      return fail('POLL_NOT_FOUND', 'Poll not found.', correlationId);
    }

    if (isPollExpiredAt(poll, this.nowProvider())) {
      await this.expirePoll(context, pollId);
      return fail('POLL_EXPIRED', 'This poll has expired.', correlationId);
    }

    if (poll.pollStatus !== 'ACTIVE') {
      return fail('POLL_ALREADY_CLOSED', 'This poll is not active.', correlationId);
    }

    const validOption = poll.options.some(o => o.optionId === optionId);
    if (!validOption) {
      return fail('POLL_OPTION_INVALID', 'Selected poll option is invalid.', correlationId);
    }

    const votesMap = this.getPollVotesMap(pollId);
    const existingVote = votesMap.get(context.participantId);
    const nowIso = new Date(this.nowProvider()).toISOString();

    if (existingVote) {
      if (clientVoteId && existingVote.clientVoteId === clientVoteId) {
        return ok(existingVote, correlationId);
      }
      if (!settings.allowVoteChanges) {
        return fail('POLL_DUPLICATE_VOTE', 'You have already voted in this poll.', correlationId);
      }
      if (existingVote.optionId === optionId) {
        return ok(existingVote, correlationId);
      }
      const updatedVote: WatchPartyPollVote = {
        ...existingVote,
        optionId,
        updatedAt: nowIso,
        correlationId,
        voteStatus: 'accepted',
      };
      votesMap.set(context.participantId, updatedVote);
      this.emitPollEvent(context, 'poll_vote_updated', updatedVote, correlationId);
      this.notifyListeners(context.roomId, context.roomSessionId);
      this.trackPollAnalytics('watch_party_poll_vote_updated', {
        role: context.participantRole,
        poll_id: pollId,
      });
      return ok(updatedVote, correlationId);
    }

    const vote: WatchPartyPollVote = {
      voteId: `vote_${this.nowProvider()}_${Math.random().toString(36).slice(2, 7)}`,
      clientVoteId,
      pollId,
      roomId: context.roomId,
      roomSessionId: context.roomSessionId,
      participantId: context.participantId,
      optionId,
      submittedAt: nowIso,
      correlationId,
      voteStatus: 'accepted',
    };

    votesMap.set(context.participantId, vote);
    sessionPolls.set(pollId, {
      ...poll,
      totalVoteCount: votesMap.size,
    });

    this.emitPollEvent(context, 'poll_vote_submitted', vote, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackPollAnalytics('watch_party_poll_vote_submitted', {
      role: context.participantRole,
      poll_id: pollId,
    });

    return ok(vote, correlationId);
  }

  async closePoll(
    context: WatchPartyEngagementContext,
    pollId: string,
  ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> {
    const correlationId = makeCorrelationId('poll_close');
    const sessionCheck = await this.validateRoomSession(context, correlationId);
    if (!sessionCheck.success) {
      return fail(sessionCheck.errorCode!, sessionCheck.message!, correlationId);
    }

    const [roomRes, participantsRes] = await Promise.all([
      watchPartyApi.getRoomDetails(context.roomId),
      watchPartyApi.getParticipants(context.roomId),
    ]);
    const room = roomRes?.data!;
    const participant =
      participantsRes?.data?.find((p: {id: string}) => p.id === context.participantId) ?? null;
    const settings = this.getSettings(context);
    if (
      !canPerformWatchPartyEngagementAction('close_poll', {
        room,
        participant,
        context,
        settings,
      })
    ) {
      return fail('POLL_PERMISSION_DENIED', 'Only the host can close a poll.', correlationId);
    }

    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    const poll = sessionPolls.get(pollId);
    if (!poll) {
      return fail('POLL_NOT_FOUND', 'Poll not found.', correlationId);
    }
    if (poll.pollStatus === 'CLOSED') {
      return ok(poll, correlationId);
    }
    if (!canTransitionPollStatus(poll.pollStatus, 'CLOSED')) {
      return fail('POLL_ALREADY_CLOSED', `Cannot close poll from ${poll.pollStatus} state.`, correlationId);
    }

    const closed: WatchPartyPoll = {
      ...poll,
      pollStatus: 'CLOSED',
      closedAt: new Date(this.nowProvider()).toISOString(),
    };
    sessionPolls.set(pollId, closed);
    this.emitPollEvent(context, 'poll_closed', closed, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackPollAnalytics('watch_party_poll_closed', {
      role: context.participantRole,
      poll_id: pollId,
      total_vote_count: closed.totalVoteCount,
    });

    return ok(closed, correlationId);
  }

  async expirePoll(
    context: WatchPartyEngagementContext,
    pollId: string,
  ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> {
    const correlationId = makeCorrelationId('poll_expire');
    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    const poll = sessionPolls.get(pollId);
    if (!poll) {
      return fail('POLL_NOT_FOUND', 'Poll not found.', correlationId);
    }
    if (poll.pollStatus === 'EXPIRED') {
      return ok(poll, correlationId);
    }
    if (!canTransitionPollStatus(poll.pollStatus, 'EXPIRED')) {
      return fail('POLL_ALREADY_CLOSED', `Cannot expire poll from ${poll.pollStatus} state.`, correlationId);
    }

    const expired: WatchPartyPoll = {
      ...poll,
      pollStatus: 'EXPIRED',
      closedAt: new Date(this.nowProvider()).toISOString(),
    };
    sessionPolls.set(pollId, expired);
    this.emitPollEvent(context, 'poll_expired', expired, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackPollAnalytics('watch_party_poll_expired', {
      role: context.participantRole,
      poll_id: pollId,
      total_vote_count: expired.totalVoteCount,
    });
    return ok(expired, correlationId);
  }

  async cancelPoll(
    context: WatchPartyEngagementContext,
    pollId: string,
  ): Promise<WatchPartyPollOperationResult<WatchPartyPoll>> {
    const correlationId = makeCorrelationId('poll_cancel');
    const sessionCheck = await this.validateRoomSession(context, correlationId);
    if (!sessionCheck.success) {
      return fail(sessionCheck.errorCode!, sessionCheck.message!, correlationId);
    }

    const [roomRes, participantsRes] = await Promise.all([
      watchPartyApi.getRoomDetails(context.roomId),
      watchPartyApi.getParticipants(context.roomId),
    ]);
    const room = roomRes?.data!;
    const participant =
      participantsRes?.data?.find((p: {id: string}) => p.id === context.participantId) ?? null;
    const settings = this.getSettings(context);
    if (
      !canPerformWatchPartyEngagementAction('close_poll', {
        room,
        participant,
        context,
        settings,
      })
    ) {
      return fail('POLL_PERMISSION_DENIED', 'Only the host can cancel a poll.', correlationId);
    }

    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    const poll = sessionPolls.get(pollId);
    if (!poll) {
      return fail('POLL_NOT_FOUND', 'Poll not found.', correlationId);
    }
    if (poll.pollStatus === 'CANCELED') {
      return ok(poll, correlationId);
    }
    if (!canTransitionPollStatus(poll.pollStatus, 'CANCELED')) {
      return fail('POLL_CANCELED', `Cannot cancel poll from ${poll.pollStatus} state.`, correlationId);
    }

    const canceled: WatchPartyPoll = {
      ...poll,
      pollStatus: 'CANCELED',
      canceledAt: new Date(this.nowProvider()).toISOString(),
    };
    sessionPolls.set(pollId, canceled);
    this.emitPollEvent(context, 'poll_canceled', canceled, correlationId);
    this.notifyListeners(context.roomId, context.roomSessionId);
    this.trackPollAnalytics('watch_party_poll_canceled', {
      role: context.participantRole,
      poll_id: pollId,
    });
    return ok(canceled, correlationId);
  }

  getActivePolls(context: WatchPartyEngagementContext): WatchPartyPoll[] {
    const nowMs = this.nowProvider();
    return this.listPolls(context.roomId, context.roomSessionId).filter(
      p => p.pollStatus === 'ACTIVE' && !isPollExpiredAt(p, nowMs),
    );
  }

  getPollHistory(context: WatchPartyEngagementContext): WatchPartyPoll[] {
    return this.listPolls(context.roomId, context.roomSessionId).slice(
      0,
      WATCH_PARTY_POLL_LIMITS.maxPollHistoryPerRoom,
    );
  }

  getParticipantVote(
    context: WatchPartyEngagementContext,
    pollId: string,
  ): WatchPartyPollVote | null {
    return this.getPollVotesMap(pollId).get(context.participantId) ?? null;
  }

  getPollResults(
    context: WatchPartyEngagementContext,
    pollId: string,
  ): WatchPartyPollOperationResult<WatchPartyPollResults> {
    const correlationId = makeCorrelationId('poll_results');
    const poll = this.getSessionPollsMap(context.roomId, context.roomSessionId).get(pollId);
    if (!poll) {
      return fail('POLL_NOT_FOUND', 'Poll not found.', correlationId);
    }
    if (!canViewPollResults(poll, context.participantRole)) {
      return fail('POLL_PERMISSION_DENIED', 'Results are not visible yet.', correlationId);
    }
    const votes = Array.from(this.getPollVotesMap(pollId).values());
    const results = calculatePollResults(
      poll,
      votes,
      new Date(this.nowProvider()).toISOString(),
    );
    return ok(results, correlationId);
  }

  /**
   * __DEV__ helper: simulates adding (+1) or removing (-1) a mock participant vote
   * so TV remote testing can verify live result bars increasing and decreasing.
   */
  simulateDevVote(
    context: WatchPartyEngagementContext,
    pollId: string,
    optionId: string,
    delta: 1 | -1,
  ): void {
    const sessionPolls = this.getSessionPollsMap(context.roomId, context.roomSessionId);
    const poll = sessionPolls.get(pollId);
    if (!poll || poll.pollStatus !== 'ACTIVE') {
      return;
    }
    const votesMap = this.getPollVotesMap(pollId);
    const nowIso = new Date(this.nowProvider()).toISOString();

    if (delta === 1) {
      const simId = `dev_sim_${this.nowProvider()}_${Math.random().toString(36).slice(2, 6)}`;
      votesMap.set(simId, {
        voteId: `vote_${simId}`,
        pollId,
        roomId: context.roomId,
        roomSessionId: context.roomSessionId,
        participantId: simId,
        optionId,
        submittedAt: nowIso,
        correlationId: makeCorrelationId('dev_sim'),
        voteStatus: 'accepted',
      });
    } else {
      // Remove the most recent simulated vote for this option (or any vote for this option)
      const matchingKey = Array.from(votesMap.entries())
        .reverse()
        .find(([, v]) => v.optionId === optionId)?.[0];
      if (matchingKey) {
        votesMap.delete(matchingKey);
      }
    }

    sessionPolls.set(pollId, {
      ...poll,
      totalVoteCount: votesMap.size,
    });
    this.notifyListeners(context.roomId, context.roomSessionId);
  }

  cleanupSession(roomId: string, roomSessionId: string): void {
    const key = getRoomSessionKey(roomId, roomSessionId);
    const unsub = this.transportUnsubscribes.get(key);
    if (unsub) {
      unsub();
      this.transportUnsubscribes.delete(key);
    }
    this.listeners.delete(key);
    this.pollsBySession.delete(key);
  }
}

export const watchPartyPollService = new WatchPartyPollService();
