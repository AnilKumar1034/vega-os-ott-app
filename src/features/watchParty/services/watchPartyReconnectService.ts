/**
 * Watch Party Reconnect Service (Day 5)
 * Manages bounded reconnection attempts, exponential backoff, state notifications,
 * and cancellation triggers for network/transport resilience.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService, AnalyticsEvents} from '../../../analytics';
import {
  DEFAULT_WATCH_PARTY_RECONNECT_CONFIG,
} from '../constants/watchPartyLifecycle.constants';
import {
  WatchPartyReconnectConfig,
  WatchPartyReconnectState,
} from '../types/watchPartyLifecycle.types';

export type ReconnectStateListener = (state: WatchPartyReconnectState) => void;

export class WatchPartyReconnectService {
  private config: WatchPartyReconnectConfig;
  private state: WatchPartyReconnectState = {
    status: 'idle',
    attempts: 0,
  };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners: Set<ReconnectStateListener> = new Set();
  private roomId?: string;
  private isDestroyed: boolean = false;
  private isCancelled: boolean = false;
  private pendingResolver: ((value: boolean) => void) | null = null;

  constructor(
    config: Partial<WatchPartyReconnectConfig> = {},
    roomId?: string,
  ) {
    this.config = {...DEFAULT_WATCH_PARTY_RECONNECT_CONFIG, ...config};
    this.roomId = roomId;
  }

  public getState(): WatchPartyReconnectState {
    return {...this.state};
  }

  public getAttempts(): number {
    return this.state.attempts;
  }

  public isReconnecting(): boolean {
    return this.state.status === 'reconnecting';
  }

  public subscribe(listener: ReconnectStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const currentState = this.getState();
    this.listeners.forEach(listener => {
      try {
        listener(currentState);
      } catch (e) {
        // Suppress listener callback errors
      }
    });
  }

  public calculateBackoffDelay(attempt: number): number {
    const delay =
      this.config.initialDelayMs *
      Math.pow(this.config.backoffFactor, Math.max(0, attempt - 1));
    return Math.min(delay, this.config.maxDelayMs);
  }

  /**
   * Starts a bounded reconnection attempt loop with exponential backoff.
   */
  public async startReconnect(
    reconnectAction: () => Promise<boolean>,
  ): Promise<boolean> {
    if (this.isDestroyed) {
      return false;
    }

    if (this.state.status === 'reconnecting' && this.timer) {
      // Already running a reconnection sequence
      return false;
    }

    if (this.state.attempts >= this.config.maxReconnectAttempts) {
      this.state = {
        ...this.state,
        status: 'exhausted',
        error: 'Max reconnection attempts reached',
      };
      this.notifyListeners();
      return false;
    }

    const currentAttempt = this.state.attempts + 1;
    const delayMs = this.calculateBackoffDelay(currentAttempt);

    this.state = {
      status: 'reconnecting',
      attempts: currentAttempt,
      nextRetryDelayMs: delayMs,
      error: undefined,
    };
    this.notifyListeners();

    if (this.roomId) {
      analyticsService
        .track(AnalyticsEvents.WATCH_PARTY_RECONNECT_STARTED as any, {
          roomId: this.roomId,
          attempt: currentAttempt,
          delayMs,
        })
        .catch(() => {});
    }

    this.isCancelled = false;
    return new Promise<boolean>(resolve => {
      this.pendingResolver = resolve;
      this.clearTimer();
      this.timer = setTimeout(async () => {
        this.timer = null;
        if (this.isDestroyed || this.isCancelled) {
          if (this.pendingResolver === resolve) {
            this.pendingResolver = null;
          }
          resolve(false);
          return;
        }

        try {
          const success = await reconnectAction();
          if (this.isDestroyed || this.isCancelled) {
            if (this.pendingResolver === resolve) {
              this.pendingResolver = null;
            }
            resolve(false);
            return;
          }

          if (this.pendingResolver === resolve) {
            this.pendingResolver = null;
          }

          if (success) {
            this.state = {
              status: 'reconnected',
              attempts: currentAttempt,
              nextRetryDelayMs: undefined,
              error: undefined,
            };
            this.notifyListeners();

            if (this.roomId) {
              analyticsService
                .track(AnalyticsEvents.WATCH_PARTY_RECONNECT_COMPLETED as any, {
                  roomId: this.roomId,
                  totalAttempts: currentAttempt,
                })
                .catch(() => {});
            }
            resolve(true);
          } else {
            // Attempt failed, check if we can retry
            if (currentAttempt < this.config.maxReconnectAttempts) {
              const nextResult = await this.startReconnect(reconnectAction);
              resolve(nextResult);
            } else {
              this.state = {
                status: 'exhausted',
                attempts: currentAttempt,
                nextRetryDelayMs: undefined,
                error: 'Max reconnection attempts reached',
              };
              this.notifyListeners();

              if (this.roomId) {
                analyticsService
                  .track(AnalyticsEvents.WATCH_PARTY_RECONNECT_FAILED as any, {
                    roomId: this.roomId,
                    totalAttempts: currentAttempt,
                    reason: 'Attempts exhausted',
                  })
                  .catch(() => {});
              }
              resolve(false);
            }
          }
        } catch (error: any) {
          if (this.isDestroyed || this.isCancelled) {
            resolve(false);
            return;
          }

          if (currentAttempt < this.config.maxReconnectAttempts) {
            const nextResult = await this.startReconnect(reconnectAction);
            resolve(nextResult);
          } else {
            this.state = {
              status: 'exhausted',
              attempts: currentAttempt,
              nextRetryDelayMs: undefined,
              error: error?.message || 'Reconnection error',
            };
            this.notifyListeners();

            if (this.roomId) {
              analyticsService
                .track(AnalyticsEvents.WATCH_PARTY_RECONNECT_FAILED as any, {
                  roomId: this.roomId,
                  totalAttempts: currentAttempt,
                  reason: error?.message || 'Error',
                })
                .catch(() => {});
            }
            resolve(false);
          }
        }
      }, delayMs);
    });
  }

  /**
   * Cancels any pending reconnection attempts and marks status cancelled.
   */
  public cancelReconnect(): void {
    this.isCancelled = true;
    this.clearTimer();
    if (this.pendingResolver) {
      this.pendingResolver(false);
      this.pendingResolver = null;
    }
    if (this.state.status === 'reconnecting') {
      this.state = {
        ...this.state,
        status: 'cancelled',
        nextRetryDelayMs: undefined,
      };
      this.notifyListeners();
    }
  }

  /**
   * Resets attempts and returns to idle state.
   */
  public reset(): void {
    this.clearTimer();
    this.state = {
      status: 'idle',
      attempts: 0,
      nextRetryDelayMs: undefined,
      error: undefined,
    };
    this.notifyListeners();
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.cancelReconnect();
    this.listeners.clear();
  }
}
