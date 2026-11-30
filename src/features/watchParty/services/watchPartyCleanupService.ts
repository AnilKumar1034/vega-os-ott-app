/**
 * Watch Party Cleanup Service (Day 5)
 * Centralized, idempotent resource cleanup for Watch Party teardown.
 * Safely unbinds transports, sync engines, listeners, timers, and active reconnects.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService, AnalyticsEvents} from '../../../analytics';
import {
  WatchPartyCleanupReport,
  WatchPartyDisconnectReason,
} from '../types/watchPartyLifecycle.types';
import {WatchPartyReconnectService} from './watchPartyReconnectService';
import {WatchPartySyncEngine} from './watchPartySyncEngine';
import {WatchPartySyncTransport} from './watchPartySyncTransport';

export interface WatchPartyCleanupOptions {
  roomId?: string;
  participantId?: string;
  reason?: WatchPartyDisconnectReason;
  transport?: WatchPartySyncTransport | null;
  syncEngine?: WatchPartySyncEngine | null;
  reconnectService?: WatchPartyReconnectService | null;
  timers?: Array<ReturnType<typeof setTimeout> | ReturnType<typeof setInterval> | number | null | undefined>;
  subscriptions?: Array<(() => void) | null | undefined>;
}

export class WatchPartyCleanupService {
  /**
   * Executes idempotent teardown of all allocated Watch Party resources.
   */
  public static async cleanup(
    options: WatchPartyCleanupOptions,
  ): Promise<WatchPartyCleanupReport> {
    const {
      roomId,
      reason = 'unknown',
      transport,
      syncEngine,
      reconnectService,
      timers = [],
      subscriptions = [],
    } = options;

    let transportDisconnected = false;
    let listenersRemoved = 0;
    let timersCleared = 0;
    let sessionCleared = false;

    // 1. Cancel active reconnect sequences
    if (reconnectService) {
      try {
        reconnectService.cancelReconnect();
        reconnectService.destroy();
      } catch (e) {
        // Ignore destruction errors
      }
    }

    // 2. Clear all registered timers and intervals
    for (const timer of timers) {
      if (timer !== null && timer !== undefined) {
        try {
          clearTimeout(timer as any);
          clearInterval(timer as any);
          timersCleared++;
        } catch (e) {
          // Ignore clear errors
        }
      }
    }

    // 3. Unregister and execute subscription disposers
    for (const unsubscribe of subscriptions) {
      if (typeof unsubscribe === 'function') {
        try {
          unsubscribe();
          listenersRemoved++;
        } catch (e) {
          // Ignore unregister errors
        }
      }
    }

    // 4. Teardown sync engine
    if (syncEngine) {
      try {
        syncEngine.destroy();
        sessionCleared = true;
      } catch (e) {
        // Ignore sync engine destroy errors
      }
    }

    // 5. Disconnect transport connection
    if (transport && roomId) {
      try {
        await transport.disconnect(roomId);
        transportDisconnected = true;
      } catch (e) {
        // Ignore disconnect failure
      }
    }

    const report: WatchPartyCleanupReport = {
      transportDisconnected,
      listenersRemoved,
      timersCleared,
      sessionCleared,
      timestamp: Date.now(),
    };

    if (roomId) {
      analyticsService
        .track(AnalyticsEvents.WATCH_PARTY_CLEANUP_COMPLETED as any, {
          roomId,
          reason,
          timersCleared,
          listenersRemoved,
          transportDisconnected,
        })
        .catch(() => {});
    }

    return report;
  }
}
