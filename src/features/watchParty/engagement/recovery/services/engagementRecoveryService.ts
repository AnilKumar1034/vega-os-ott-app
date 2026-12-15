/**
 * Watch Party Engagement Recovery Service (Firebase Day 5)
 * Restores authoritative Poll and Trivia state from Firebase repositories,
 * reconciles uncertain pending operations, and handles room/profile invalidation.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService} from '../../../../../analytics';
import {WatchPartyEngagementContext} from '../../types/watchPartyEngagement.types';
import {WatchPartyPollRepository} from '../../polls/types/watchPartyPoll.repository.types';
import {FirebaseWatchPartyPollRepository} from '../../polls/services/firebaseWatchPartyPollRepository';
import {WatchPartyPollVote} from '../../polls/types/watchPartyPoll.types';
import {WatchPartyTriviaRepository} from '../../trivia/types/watchPartyTrivia.repository.types';
import {FirebaseWatchPartyTriviaRepository} from '../../trivia/services/firebaseWatchPartyTriviaRepository';
import {WatchPartyTriviaAnswer} from '../../trivia/types/watchPartyTrivia.types';
import {
  PendingOperationRecord,
  RestoredEngagementState,
} from '../types/engagementRecovery.types';
import {classifyFirebaseRecoveryError} from '../utils/recoveryRetry';
import {engagementSubscriptionManager} from './engagementSubscriptionManager';

export class EngagementRecoveryService {
  private invalidatedSessions = new Set<string>();

  constructor(
    private readonly pollRepo: WatchPartyPollRepository = new FirebaseWatchPartyPollRepository(),
    private readonly triviaRepo: WatchPartyTriviaRepository = new FirebaseWatchPartyTriviaRepository(),
  ) {}

  private sessionKey(roomId: string, roomSessionId: string): string {
    return `${roomId}::${roomSessionId}`;
  }

  private track(eventName: string, params: Record<string, unknown>): void {
    analyticsService.track(eventName as any, params).catch(() => {});
  }

  invalidateContext(roomId: string, roomSessionId: string): void {
    this.invalidatedSessions.add(this.sessionKey(roomId, roomSessionId));
    engagementSubscriptionManager.cleanupSession(roomId, roomSessionId);
  }

  isInvalidated(roomId: string, roomSessionId: string): boolean {
    return this.invalidatedSessions.has(this.sessionKey(roomId, roomSessionId));
  }

  async restoreRoomEngagementState(
    context: WatchPartyEngagementContext,
    activeTriviaSessionId?: string,
  ): Promise<RestoredEngagementState> {
    if (!context.isAuthenticated || !context.roomId || !context.participantId) {
      throw new Error('Cannot restore engagement state without authenticated context.');
    }
    if (this.isInvalidated(context.roomId, context.roomSessionId)) {
      throw new Error('Room session has been invalidated.');
    }

    this.track('watch_party_engagement_reconnect_started', {
      room_id: context.roomId,
      role: context.participantRole,
    });

    try {
      const polls = await this.pollRepo.getPolls(context.roomId);
      const participantVotes: Record<string, WatchPartyPollVote | null> = {};
      const activePoll = polls.find(p => p.pollStatus === 'ACTIVE');
      if (activePoll) {
        participantVotes[activePoll.pollId] = await this.pollRepo.getParticipantVote(
          context.roomId,
          activePoll.pollId,
          context.participantId,
        );
      }

      this.track('watch_party_poll_state_restored', {
        room_id: context.roomId,
        poll_count: polls.length,
      });

      const sessions = activeTriviaSessionId
        ? [await this.triviaRepo.getSession(context.roomId, activeTriviaSessionId)].filter(
            (s): s is NonNullable<typeof s> => s !== null,
          )
        : await this.triviaRepo.getSessions(context.roomId);

      const triviaSession = sessions[0] ?? null;
      const triviaQuestions = triviaSession
        ? await this.triviaRepo.getQuestions(context.roomId, triviaSession.triviaSessionId)
        : [];
      const triviaScores = triviaSession
        ? await this.triviaRepo.getScores(context.roomId, triviaSession.triviaSessionId)
        : [];

      const participantAnswers: Record<string, WatchPartyTriviaAnswer | null> = {};
      if (triviaSession && triviaQuestions.length > 0) {
        const currentQ =
          triviaQuestions[triviaSession.currentQuestionIndex] ?? triviaQuestions[0];
        if (currentQ) {
          participantAnswers[currentQ.questionId] =
            await this.triviaRepo.getParticipantAnswer(
              context.roomId,
              triviaSession.triviaSessionId,
              currentQ.questionId,
              context.participantId,
            );
        }
      }

      if (triviaSession) {
        this.track('watch_party_trivia_state_restored', {
          room_id: context.roomId,
          session_id: triviaSession.triviaSessionId,
        });
      }

      this.track('watch_party_engagement_reconnect_completed', {
        room_id: context.roomId,
        role: context.participantRole,
      });

      return {
        roomId: context.roomId,
        roomSessionId: context.roomSessionId,
        polls,
        participantVotes,
        triviaSession,
        triviaQuestions,
        participantAnswers,
        triviaScores,
        restoredAt: new Date().toISOString(),
      };
    } catch (err) {
      this.track('watch_party_engagement_reconnect_failed', {
        room_id: context.roomId,
        classification: classifyFirebaseRecoveryError(err),
      });
      throw err;
    }
  }

  async reconcilePendingPollVote(
    op: PendingOperationRecord,
    pollId: string,
  ): Promise<PendingOperationRecord> {
    if (this.isInvalidated(op.roomId, op.roomSessionId)) {
      return {...op, status: 'failed'};
    }
    const existing = await this.pollRepo.getParticipantVote(
      op.roomId,
      pollId,
      op.participantId,
    );
    if (existing) {
      this.track('watch_party_engagement_operation_reconciled', {
        operation_type: op.operationType,
        status: 'confirmed',
      });
      return {...op, status: 'confirmed'};
    }
    return {...op, status: 'unknown'};
  }

  async reconcilePendingTriviaAnswer(
    op: PendingOperationRecord,
    sessionId: string,
    questionId: string,
  ): Promise<PendingOperationRecord> {
    if (this.isInvalidated(op.roomId, op.roomSessionId)) {
      return {...op, status: 'failed'};
    }
    const existing = await this.triviaRepo.getParticipantAnswer(
      op.roomId,
      sessionId,
      questionId,
      op.participantId,
    );
    if (existing) {
      this.track('watch_party_engagement_operation_reconciled', {
        operation_type: op.operationType,
        status: 'confirmed',
      });
      return {...op, status: 'confirmed'};
    }
    return {...op, status: 'unknown'};
  }
}

export const engagementRecoveryService = new EngagementRecoveryService();
