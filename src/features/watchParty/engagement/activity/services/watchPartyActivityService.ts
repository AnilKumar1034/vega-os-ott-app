/**
 * Watch Party Activity Feed Service (Day 4)
 * Bounded in-memory projection over validated Watch Party engagement events.
 * Reuses watchPartyEngagementService for transport, validation, deduplication, and permissions.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService} from '../../../../../analytics';
import {watchPartyEngagementService} from '../../services/watchPartyEngagementService';
import {WATCH_PARTY_ACTIVITY_LIMITS} from '../constants/watchPartyActivity.constants';
import {
  WatchPartyActivityContext,
  WatchPartyActivityEntry,
  WatchPartyActivityResult,
} from '../types/watchPartyActivity.types';
import {compareActivityEntries} from '../utils/watchPartyActivityOrdering';
import {mapEngagementEventToActivity} from './watchPartyActivityAggregator';

type ActivityUpdateHandler = (entries: WatchPartyActivityEntry[]) => void;

const roomKey = (context: WatchPartyActivityContext) =>
  `${context.roomId}:${context.roomSessionId}`;

const correlation = () =>
  `act-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export class WatchPartyActivityService {
  private readonly activitiesByRoom = new Map<string, WatchPartyActivityEntry[]>();
  private readonly seenIdsByRoom = new Map<string, Set<string>>();
  private readonly listeners = new Map<string, Map<string, ActivityUpdateHandler>>();
  private readonly transportSubs = new Map<string, string>();
  private readonly subToRoom = new Map<string, string>();

  private getMaxEntries(context: WatchPartyActivityContext): number {
    const settings = watchPartyEngagementService.getSettings(context);
    return (
      settings.maximumActivityFeedEntries ||
      WATCH_PARTY_ACTIVITY_LIMITS.maxEntries
    );
  }

  private insertEntry(
    context: WatchPartyActivityContext,
    entry: WatchPartyActivityEntry,
  ): boolean {
    const key = roomKey(context);
    let seen = this.seenIdsByRoom.get(key);
    if (!seen) {
      seen = new Set<string>();
      this.seenIdsByRoom.set(key, seen);
    }

    if (seen.has(entry.activityId) || seen.has(entry.sourceEventId)) {
      return false;
    }

    seen.add(entry.activityId);
    seen.add(entry.sourceEventId);

    const existing = this.activitiesByRoom.get(key) || [];
    const updated = [...existing, entry].sort(compareActivityEntries);
    const maxEntries = this.getMaxEntries(context);
    const bounded =
      updated.length > maxEntries ? updated.slice(-maxEntries) : updated;

    this.activitiesByRoom.set(key, bounded);
    this.listeners.get(key)?.forEach(handler => handler(bounded));
    return true;
  }

  async getRecentActivities(
    context: WatchPartyActivityContext,
    limit: number = WATCH_PARTY_ACTIVITY_LIMITS.defaultPageSize,
  ): Promise<WatchPartyActivityResult<WatchPartyActivityEntry[]>> {
    const correlationId = correlation();
    const initialized = await watchPartyEngagementService.initialize(context);
    if (!initialized.success) {
      return {
        success: false,
        errorCode: initialized.errorCode,
        message: initialized.message,
        correlationId,
      };
    }

    const canView = await watchPartyEngagementService.canPerform(
      context,
      'view_activity_feed',
    );
    if (!canView) {
      return {
        success: false,
        errorCode: 'PARTICIPANT_NOT_AUTHORIZED',
        message: 'Activity feed is unavailable for this profile.',
        correlationId,
      };
    }

    const entries = this.activitiesByRoom.get(roomKey(context)) || [];
    const sliced = limit > 0 ? entries.slice(-limit) : entries;
    analyticsService
      .track('watch_party_activity_history_loaded' as any, {
        count: sliced.length,
        role: context.participantRole,
      })
      .catch(() => {});

    return {success: true, data: [...sliced], correlationId};
  }

  subscribe(
    context: WatchPartyActivityContext,
    handler: ActivityUpdateHandler,
  ): string {
    const key = roomKey(context);
    let roomListeners = this.listeners.get(key);
    if (!roomListeners) {
      roomListeners = new Map<string, ActivityUpdateHandler>();
      this.listeners.set(key, roomListeners);
    }

    if (!this.transportSubs.has(key)) {
      const transportSubId = watchPartyEngagementService.subscribe(
        context,
        event => {
          const entry = mapEngagementEventToActivity(event);
          if (!entry) return;
          const inserted = this.insertEntry(context, entry);
          if (inserted) {
            analyticsService
              .track('watch_party_activity_received' as any, {
                activity_type: entry.activityType,
              })
              .catch(() => {});
          }
        },
      );
      this.transportSubs.set(key, transportSubId);
    }

    const subId = `act-sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    roomListeners.set(subId, handler);
    this.subToRoom.set(subId, key);
    return subId;
  }

  unsubscribe(subscriptionId: string): void {
    const key = this.subToRoom.get(subscriptionId);
    if (!key) return;
    this.subToRoom.delete(subscriptionId);
    const roomListeners = this.listeners.get(key);
    roomListeners?.delete(subscriptionId);

    if (roomListeners && roomListeners.size === 0) {
      this.listeners.delete(key);
      const transportSubId = this.transportSubs.get(key);
      if (transportSubId) {
        watchPartyEngagementService.unsubscribe(transportSubId);
        this.transportSubs.delete(key);
      }
    }
  }

  clearRoom(context: WatchPartyActivityContext): void {
    const key = roomKey(context);
    const transportSubId = this.transportSubs.get(key);
    if (transportSubId) {
      watchPartyEngagementService.unsubscribe(transportSubId);
      this.transportSubs.delete(key);
    }
    this.listeners.get(key)?.forEach((_h, id) => this.subToRoom.delete(id));
    this.listeners.delete(key);
    this.activitiesByRoom.delete(key);
    this.seenIdsByRoom.delete(key);
  }

  resetForTests(): void {
    this.transportSubs.forEach(subId =>
      watchPartyEngagementService.unsubscribe(subId),
    );
    this.transportSubs.clear();
    this.listeners.clear();
    this.subToRoom.clear();
    this.activitiesByRoom.clear();
    this.seenIdsByRoom.clear();
  }
}

export const watchPartyActivityService = new WatchPartyActivityService();
