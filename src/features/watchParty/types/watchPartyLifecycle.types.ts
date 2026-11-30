/**
 * Watch Party Room Lifecycle, Resilience & Recovery Types (Day 5)
 * Strongly typed definitions for room state machines, participant lifecycle,
 * reconnection strategies, and resource cleanup contracts.
 * LogiXstream Amazon Vega OS React Native Application
 */

export type WatchPartyRoomLifecycleState =
  | 'created'
  | 'waiting'
  | 'active'
  | 'closing'
  | 'closed'
  | 'expired';

export type WatchPartyParticipantLifecycleState =
  | 'joined'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'reconnecting'
  | 'leaving'
  | 'left';

export type WatchPartyDisconnectReason =
  | 'transport_error'
  | 'app_backgrounded'
  | 'manual_leave'
  | 'host_left'
  | 'room_closed'
  | 'room_expired'
  | 'profile_switched'
  | 'auth_changed'
  | 'unknown';

export interface WatchPartyReconnectConfig {
  maxReconnectAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffFactor: number;
}

export interface WatchPartyReconnectState {
  status: 'idle' | 'reconnecting' | 'reconnected' | 'exhausted' | 'cancelled';
  attempts: number;
  nextRetryDelayMs?: number;
  error?: string;
}

export type WatchPartyLifecycleAction =
  | 'create'
  | 'open_lobby'
  | 'start_playback'
  | 'close'
  | 'expire'
  | 'host_depart';

export interface WatchPartyLifecycleValidationResult {
  isValid: boolean;
  canProceed: boolean;
  reason?: string;
}

export interface WatchPartyCleanupReport {
  transportDisconnected: boolean;
  listenersRemoved: number;
  timersCleared: number;
  sessionCleared: boolean;
  timestamp: number;
}
