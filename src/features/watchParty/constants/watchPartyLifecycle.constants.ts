/**
 * Watch Party Room Lifecycle, Resilience & Recovery Constants (Day 5)
 * Transition matrices, default configurations, test IDs, and user feedback messages.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  WatchPartyParticipantLifecycleState,
  WatchPartyReconnectConfig,
  WatchPartyRoomLifecycleState,
} from '../types/watchPartyLifecycle.types';

export const DEFAULT_WATCH_PARTY_RECONNECT_CONFIG: WatchPartyReconnectConfig = {
  maxReconnectAttempts: 4,
  initialDelayMs: 1000,
  maxDelayMs: 8000,
  backoffFactor: 2,
};

export const VALID_ROOM_LIFECYCLE_TRANSITIONS: Record<
  WatchPartyRoomLifecycleState,
  WatchPartyRoomLifecycleState[]
> = {
  created: ['waiting', 'closed', 'expired'],
  waiting: ['active', 'closing', 'closed', 'expired'],
  active: ['closing', 'closed', 'expired'],
  closing: ['closed', 'expired'],
  closed: [], // Terminal
  expired: [], // Terminal
};

export const VALID_PARTICIPANT_LIFECYCLE_TRANSITIONS: Record<
  WatchPartyParticipantLifecycleState,
  WatchPartyParticipantLifecycleState[]
> = {
  joined: ['connecting', 'connected', 'leaving', 'left'],
  connecting: ['connected', 'disconnected', 'leaving', 'left'],
  connected: ['disconnected', 'reconnecting', 'leaving', 'left'],
  disconnected: ['reconnecting', 'connected', 'leaving', 'left'],
  reconnecting: ['connected', 'disconnected', 'leaving', 'left'],
  leaving: ['left'],
  left: [], // Terminal
};

export const WATCH_PARTY_LIFECYCLE_TEST_IDS = {
  lifecycleStatusBadge: 'watch-party-lifecycle-status-badge',
  reconnectStatusIndicator: 'watch-party-reconnect-status',
  roomExpiredModal: 'watch-party-room-expired-modal',
  roomClosedModal: 'watch-party-room-closed-modal',
  hostDepartureNotice: 'watch-party-host-departure-notice',
  reconnectRetryButton: 'watch-party-reconnect-retry-button',
  exitPartyButton: 'watch-party-exit-party-button',
} as const;

export const WATCH_PARTY_LIFECYCLE_MESSAGES = {
  HOST_LEFT_TITLE: 'Host Has Left',
  HOST_LEFT_MESSAGE:
    'The watch party host has left or ended the viewing session. You will be returned to the main menu.',
  ROOM_CLOSED_TITLE: 'Watch Party Ended',
  ROOM_CLOSED_MESSAGE:
    'This watch party has been concluded by the host. Thank you for watching together!',
  ROOM_EXPIRED_TITLE: 'Watch Party Expired',
  ROOM_EXPIRED_MESSAGE:
    'This watch party room has reached its maximum scheduled duration and expired.',
  RECONNECTING: 'Connection interrupted. Reconnecting to watch party...',
  RECONNECT_EXHAUSTED:
    'Unable to reconnect to the watch party. Please check your network connection.',
  EXIT_BUTTON: 'Exit Watch Party',
  RETRY_BUTTON: 'Retry Connection',
} as const;
