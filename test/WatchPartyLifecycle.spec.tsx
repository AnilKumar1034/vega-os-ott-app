/**
 * Watch Party Room Lifecycle, Resilience & Recovery Test Suite (Day 5)
 * Comprehensive testing for room lifecycle state machines, participant transitions,
 * bounded reconnection with exponential backoff, resource cleanup, and UI components.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React from 'react';
import {fireEvent, render} from '@testing-library/react-native';
import {
  DEFAULT_WATCH_PARTY_RECONNECT_CONFIG,
  VALID_PARTICIPANT_LIFECYCLE_TRANSITIONS,
  VALID_ROOM_LIFECYCLE_TRANSITIONS,
  WATCH_PARTY_LIFECYCLE_MESSAGES,
  WATCH_PARTY_LIFECYCLE_TEST_IDS,
} from '../src/features/watchParty/constants/watchPartyLifecycle.constants';
import {
  canTransitionRoomLifecycle,
  checkRoomExpiration,
  isRoomActive,
  isRoomJoinable,
  isRoomTerminated,
  mapLifecycleStateToStatus,
  mapStatusToLifecycleState,
  transitionRoomLifecycle,
  validateRoomForAction,
} from '../src/features/watchParty/services/watchPartyRoomLifecycleService';
import {
  canTransitionParticipantLifecycle,
  handleParticipantDisconnect,
  handleParticipantReconnect,
  transitionParticipantLifecycle,
  validateParticipantMembership,
} from '../src/features/watchParty/services/watchPartyParticipantLifecycleService';
import {WatchPartyReconnectService} from '../src/features/watchParty/services/watchPartyReconnectService';
import {WatchPartyCleanupService} from '../src/features/watchParty/services/watchPartyCleanupService';
import {WatchPartyRoomClosed} from '../src/features/watchParty/components/WatchPartyRoomClosed';
import {WatchPartyRoomExpired} from '../src/features/watchParty/components/WatchPartyRoomExpired';
import {WatchPartyReconnectStatus} from '../src/features/watchParty/components/WatchPartyReconnectStatus';
import {WatchPartyLifecycleStatus} from '../src/features/watchParty/components/WatchPartyLifecycleStatus';
import {WatchPartyRoom, WatchPartyParticipant} from '../src/features/watchParty/types/watchParty.types';
import {
  WatchPartyParticipantLifecycleState,
  WatchPartyRoomLifecycleState,
} from '../src/features/watchParty/types/watchPartyLifecycle.types';

describe('Watch Party Lifecycle, Resilience & Recovery (Day 5)', () => {
  const baseRoom: WatchPartyRoom = {
    id: 'room_lifecycle_001',
    roomCode: 'LIFE99',
    hostId: 'user_host_1',
    hostProfileId: 'profile_host_1',
    contentId: 'content_movie_1',
    contentType: 'movie',
    contentTitle: 'Cosmic Odyssey',
    status: 'waiting',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 120).toISOString(),
    participantCount: 2,
    maxParticipants: 5,
    isPrivate: true,
  };

  const guestParticipant: WatchPartyParticipant = {
    id: 'part_guest_1',
    userId: 'user_guest_1',
    profileId: 'profile_guest_1',
    displayName: 'Guest Alex',
    isHost: false,
    joinedAt: new Date().toISOString(),
    status: 'connected',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // -------------------------------------------------------------
  // 1. Room Lifecycle State Machine & Transition Rules
  // -------------------------------------------------------------
  describe('Room Lifecycle State Machine', () => {
    it('validates permitted transitions defined in VALID_ROOM_LIFECYCLE_TRANSITIONS', () => {
      expect(canTransitionRoomLifecycle('created', 'waiting')).toBe(true);
      expect(canTransitionRoomLifecycle('waiting', 'active')).toBe(true);
      expect(canTransitionRoomLifecycle('active', 'closing')).toBe(true);
      expect(canTransitionRoomLifecycle('closing', 'closed')).toBe(true);
      expect(canTransitionRoomLifecycle('waiting', 'expired')).toBe(true);
      expect(canTransitionRoomLifecycle('active', 'expired')).toBe(true);
    });

    it('rejects illegal transitions from terminal states', () => {
      expect(canTransitionRoomLifecycle('closed', 'active')).toBe(false);
      expect(canTransitionRoomLifecycle('closed', 'waiting')).toBe(false);
      expect(canTransitionRoomLifecycle('expired', 'active')).toBe(false);
      expect(canTransitionRoomLifecycle('expired', 'waiting')).toBe(false);
    });

    it('allows idempotent self-transitions', () => {
      expect(canTransitionRoomLifecycle('active', 'active')).toBe(true);
      expect(canTransitionRoomLifecycle('waiting', 'waiting')).toBe(true);
      expect(canTransitionRoomLifecycle('closed', 'closed')).toBe(true);
    });

    it('transitions room state and maps status correctly', () => {
      const activeRoom = transitionRoomLifecycle(baseRoom, 'active');
      expect(activeRoom.status).toBe('active');

      const closingRoom = transitionRoomLifecycle(activeRoom, 'closing');
      expect(closingRoom.status).toBe('ended');

      const closedRoom = transitionRoomLifecycle(closingRoom, 'closed');
      expect(closedRoom.status).toBe('ended');
    });

    it('throws error when attempting invalid transition', () => {
      const closedRoom: WatchPartyRoom = {...baseRoom, status: 'ended'};
      expect(() => {
        transitionRoomLifecycle(closedRoom, 'active');
      }).toThrow(/Invalid room lifecycle transition/);
    });

    it('maps status to lifecycle state correctly', () => {
      expect(mapStatusToLifecycleState('waiting')).toBe('waiting');
      expect(mapStatusToLifecycleState('active')).toBe('active');
      expect(mapStatusToLifecycleState('ended')).toBe('closed');
      expect(mapStatusToLifecycleState('expired')).toBe('expired');
    });

    it('maps lifecycle state to room status correctly', () => {
      expect(mapLifecycleStateToStatus('created')).toBe('waiting');
      expect(mapLifecycleStateToStatus('waiting')).toBe('waiting');
      expect(mapLifecycleStateToStatus('active')).toBe('active');
      expect(mapLifecycleStateToStatus('closing')).toBe('ended');
      expect(mapLifecycleStateToStatus('closed')).toBe('ended');
      expect(mapLifecycleStateToStatus('expired')).toBe('expired');
    });
  });

  // -------------------------------------------------------------
  // 2. Room Validation, Expiration & Activity Checks
  // -------------------------------------------------------------
  describe('Room Validation & Expiration', () => {
    it('validates room action for active room', () => {
      const activeRoom: WatchPartyRoom = {...baseRoom, status: 'active'};
      const result = validateRoomForAction(activeRoom, 'start_playback');
      expect(result.isValid).toBe(true);
      expect(result.canProceed).toBe(true);
    });

    it('rejects action if room has already ended or expired', () => {
      const endedRoom: WatchPartyRoom = {...baseRoom, status: 'ended'};
      const endedResult = validateRoomForAction(endedRoom, 'start_playback');
      expect(endedResult.isValid).toBe(false);
      expect(endedResult.canProceed).toBe(false);
      expect(endedResult.reason).toContain('ended');

      const expiredRoom: WatchPartyRoom = {...baseRoom, status: 'expired'};
      const expiredResult = validateRoomForAction(expiredRoom, 'start_playback');
      expect(expiredResult.isValid).toBe(false);
      expect(expiredResult.canProceed).toBe(false);
      expect(expiredResult.reason).toContain('expired');
    });

    it('detects room expiration when past expiresAt timestamp', () => {
      const pastTime = new Date(Date.now() - 1000).toISOString();
      const expiredCandidate: WatchPartyRoom = {
        ...baseRoom,
        expiresAt: pastTime,
      };

      const result = checkRoomExpiration(expiredCandidate);
      expect(result.isExpired).toBe(true);
      expect(result.room.status).toBe('expired');
    });

    it('returns isExpired false when within valid duration window', () => {
      const futureTime = new Date(Date.now() + 1000 * 60 * 60).toISOString();
      const validRoom: WatchPartyRoom = {
        ...baseRoom,
        expiresAt: futureTime,
      };

      const result = checkRoomExpiration(validRoom);
      expect(result.isExpired).toBe(false);
      expect(result.room.status).toBe('waiting');
    });

    it('accurately reports active, joinable, and terminated status', () => {
      expect(isRoomActive(baseRoom)).toBe(true);
      expect(isRoomJoinable(baseRoom)).toBe(true);
      expect(isRoomTerminated(baseRoom)).toBe(false);

      const endedRoom: WatchPartyRoom = {...baseRoom, status: 'ended'};
      expect(isRoomActive(endedRoom)).toBe(false);
      expect(isRoomJoinable(endedRoom)).toBe(false);
      expect(isRoomTerminated(endedRoom)).toBe(true);
    });
  });

  // -------------------------------------------------------------
  // 3. Participant Lifecycle & Host Departure Handling
  // -------------------------------------------------------------
  describe('Participant Lifecycle Management', () => {
    it('validates permitted participant transitions', () => {
      expect(canTransitionParticipantLifecycle('joined', 'connecting')).toBe(true);
      expect(canTransitionParticipantLifecycle('connecting', 'connected')).toBe(true);
      expect(canTransitionParticipantLifecycle('connected', 'disconnected')).toBe(true);
      expect(canTransitionParticipantLifecycle('disconnected', 'reconnecting')).toBe(true);
      expect(canTransitionParticipantLifecycle('reconnecting', 'connected')).toBe(true);
      expect(canTransitionParticipantLifecycle('connected', 'leaving')).toBe(true);
      expect(canTransitionParticipantLifecycle('leaving', 'left')).toBe(true);
    });

    it('rejects invalid transitions from left state', () => {
      expect(canTransitionParticipantLifecycle('left', 'connected')).toBe(false);
      expect(canTransitionParticipantLifecycle('left', 'reconnecting')).toBe(false);
    });

    it('transitions participant lifecycle state', () => {
      const updated = transitionParticipantLifecycle(guestParticipant, 'disconnected');
      expect(updated.status).toBe('disconnected');
    });

    it('validates participant membership against room', () => {
      expect(validateParticipantMembership([guestParticipant], 'user_guest_1')).toBe(true);
      expect(validateParticipantMembership([guestParticipant], 'unknown_user')).toBe(false);
    });

    it('handles guest disconnect without terminating the room', () => {
      const result = handleParticipantDisconnect(
        baseRoom,
        [guestParticipant],
        'user_guest_1',
        'transport_error',
      );
      expect(result.roomEnded).toBe(false);
      expect(result.updatedRoom.status).toBe('waiting');
      expect(result.updatedParticipants[0].status).toBe('disconnected');
    });

    it('terminates room under Day 1/2 policy when host departs', () => {
      const hostPart: WatchPartyParticipant = {
        ...guestParticipant,
        id: 'part_host_1',
        userId: 'user_host_1',
        isHost: true,
      };
      const result = handleParticipantDisconnect(
        baseRoom,
        [hostPart],
        'user_host_1',
        'manual_leave',
      );
      expect(result.roomEnded).toBe(true);
      expect(result.updatedRoom.status).toBe('ended');
      expect(result.updatedParticipants[0].status).toBe('disconnected');
    });

    it('handles participant reconnect', () => {
      const disconnectedPart: WatchPartyParticipant = {
        ...guestParticipant,
        status: 'disconnected',
      };
      const reconnected = handleParticipantReconnect([disconnectedPart], 'user_guest_1');
      expect(reconnected[0].status).toBe('connected');
    });
  });

  // -------------------------------------------------------------
  // 4. WatchPartyReconnectService (Exponential Backoff & Retries)
  // -------------------------------------------------------------
  describe('WatchPartyReconnectService', () => {
    it('calculates exponential backoff with bounded cap', () => {
      const service = new WatchPartyReconnectService({
        initialDelayMs: 1000,
        maxDelayMs: 8000,
        backoffFactor: 2,
        maxReconnectAttempts: 4,
      });

      expect(service.calculateBackoffDelay(1)).toBe(1000);
      expect(service.calculateBackoffDelay(2)).toBe(2000);
      expect(service.calculateBackoffDelay(3)).toBe(4000);
      expect(service.calculateBackoffDelay(4)).toBe(8000);
      expect(service.calculateBackoffDelay(5)).toBe(8000); // capped at maxDelayMs
    });

    it('successfully reconnects on first attempt', async () => {
      const service = new WatchPartyReconnectService(
        {initialDelayMs: 100},
        baseRoom.id,
      );

      const action = jest.fn().mockResolvedValue(true);
      const reconnectPromise = service.startReconnect(action);

      // Fast-forward delay
      jest.advanceTimersByTime(100);

      const result = await reconnectPromise;
      expect(result).toBe(true);
      expect(action).toHaveBeenCalledTimes(1);
      expect(service.getState().status).toBe('reconnected');
    });

    it('retries with backoff and marks exhausted after max attempts', async () => {
      const service = new WatchPartyReconnectService(
        {
          initialDelayMs: 100,
          maxDelayMs: 400,
          backoffFactor: 2,
          maxReconnectAttempts: 3,
        },
        baseRoom.id,
      );

      const action = jest.fn().mockResolvedValue(false);
      const reconnectPromise = service.startReconnect(action);

      // Advance through attempts 1, 2, 3
      // Attempt 1: delay 100ms
      await jest.advanceTimersByTimeAsync(100);
      // Attempt 2: delay 200ms
      await jest.advanceTimersByTimeAsync(200);
      // Attempt 3: delay 400ms
      await jest.advanceTimersByTimeAsync(400);

      const result = await reconnectPromise;
      expect(result).toBe(false);
      expect(action).toHaveBeenCalledTimes(3);
      expect(service.getState().status).toBe('exhausted');
    });

    it('cancels scheduled reconnection when cancelReconnect is called', async () => {
      const service = new WatchPartyReconnectService(
        {initialDelayMs: 500},
        baseRoom.id,
      );

      const action = jest.fn().mockResolvedValue(true);
      const reconnectPromise = service.startReconnect(action);

      expect(service.isReconnecting()).toBe(true);
      service.cancelReconnect();

      expect(service.getState().status).toBe('cancelled');
      await jest.advanceTimersByTimeAsync(500);

      const result = await reconnectPromise;
      expect(result).toBe(false);
      expect(action).not.toHaveBeenCalled();
    });

    it('resets state to idle', () => {
      const service = new WatchPartyReconnectService();
      service.reset();
      expect(service.getState().status).toBe('idle');
      expect(service.getAttempts()).toBe(0);
    });
  });

  // -------------------------------------------------------------
  // 5. WatchPartyCleanupService (Idempotent Resource Teardown)
  // -------------------------------------------------------------
  describe('WatchPartyCleanupService', () => {
    it('performs idempotent teardown of all allocated resources', async () => {
      const mockTransport = {
        disconnect: jest.fn().mockResolvedValue(undefined),
      };
      const mockSyncEngine = {
        destroy: jest.fn(),
      };
      const mockReconnectService = {
        cancelReconnect: jest.fn(),
        destroy: jest.fn(),
      };
      const timer1 = setTimeout(() => {}, 10000);
      const timer2 = setInterval(() => {}, 10000);
      const unsubscribe1 = jest.fn();
      const unsubscribe2 = jest.fn();

      const report = await WatchPartyCleanupService.cleanup({
        roomId: baseRoom.id,
        reason: 'manual_leave',
        transport: mockTransport as any,
        syncEngine: mockSyncEngine as any,
        reconnectService: mockReconnectService as any,
        timers: [timer1, timer2],
        subscriptions: [unsubscribe1, unsubscribe2],
      });

      expect(mockReconnectService.cancelReconnect).toHaveBeenCalled();
      expect(mockReconnectService.destroy).toHaveBeenCalled();
      expect(mockSyncEngine.destroy).toHaveBeenCalled();
      expect(mockTransport.disconnect).toHaveBeenCalledWith(baseRoom.id);
      expect(unsubscribe1).toHaveBeenCalled();
      expect(unsubscribe2).toHaveBeenCalled();

      expect(report.transportDisconnected).toBe(true);
      expect(report.listenersRemoved).toBe(2);
      expect(report.timersCleared).toBe(2);
      expect(report.sessionCleared).toBe(true);
    });

    it('handles empty cleanup options gracefully without throwing', async () => {
      const report = await WatchPartyCleanupService.cleanup({});
      expect(report.transportDisconnected).toBe(false);
      expect(report.listenersRemoved).toBe(0);
      expect(report.timersCleared).toBe(0);
      expect(report.sessionCleared).toBe(false);
    });
  });

  // -------------------------------------------------------------
  // 6. UI Components: Modals, Status Badges & Reconnect Banner
  // -------------------------------------------------------------
  describe('Lifecycle UI Components', () => {
    it('renders WatchPartyRoomClosed for host departure', () => {
      const handleExit = jest.fn();
      const {getByTestId, getByText} = render(
        <WatchPartyRoomClosed
          visible={true}
          isHostDeparted={true}
          onExit={handleExit}
        />,
      );

      expect(getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.roomClosedModal)).toBeTruthy();
      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.HOST_LEFT_TITLE)).toBeTruthy();
      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.HOST_LEFT_MESSAGE)).toBeTruthy();

      const exitBtn = getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.exitPartyButton);
      fireEvent.press(exitBtn);
      expect(handleExit).toHaveBeenCalledTimes(1);
    });

    it('renders WatchPartyRoomClosed for general room closure', () => {
      const handleExit = jest.fn();
      const {getByText} = render(
        <WatchPartyRoomClosed
          visible={true}
          isHostDeparted={false}
          onExit={handleExit}
        />,
      );

      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.ROOM_CLOSED_TITLE)).toBeTruthy();
      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.ROOM_CLOSED_MESSAGE)).toBeTruthy();
    });

    it('renders WatchPartyRoomExpired dialog', () => {
      const handleExit = jest.fn();
      const {getByTestId, getByText} = render(
        <WatchPartyRoomExpired visible={true} onExit={handleExit} />,
      );

      expect(getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.roomExpiredModal)).toBeTruthy();
      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.ROOM_EXPIRED_TITLE)).toBeTruthy();
      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.ROOM_EXPIRED_MESSAGE)).toBeTruthy();

      const exitBtn = getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.exitPartyButton);
      fireEvent.press(exitBtn);
      expect(handleExit).toHaveBeenCalledTimes(1);
    });

    it('renders WatchPartyReconnectStatus when reconnecting', () => {
      const {getByTestId, getByText} = render(
        <WatchPartyReconnectStatus
          reconnectState={{status: 'reconnecting', attempts: 2}}
        />,
      );

      expect(getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.reconnectStatusIndicator)).toBeTruthy();
      expect(getByText(/Reconnecting to watch party... \(Attempt 2\)/)).toBeTruthy();
    });

    it('renders WatchPartyReconnectStatus when attempts exhausted with retry button', () => {
      const handleRetry = jest.fn();
      const {getByTestId, getByText} = render(
        <WatchPartyReconnectStatus
          reconnectState={{status: 'exhausted', attempts: 4}}
          onRetry={handleRetry}
        />,
      );

      expect(getByText(WATCH_PARTY_LIFECYCLE_MESSAGES.RECONNECT_EXHAUSTED)).toBeTruthy();
      const retryBtn = getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.reconnectRetryButton);
      fireEvent.press(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });

    it('renders WatchPartyLifecycleStatus badge with correct room states', () => {
      const {getByTestId, getByText, rerender} = render(
        <WatchPartyLifecycleStatus roomState="active" />,
      );

      expect(getByTestId(WATCH_PARTY_LIFECYCLE_TEST_IDS.lifecycleStatusBadge)).toBeTruthy();
      expect(getByText('ACTIVE')).toBeTruthy();

      rerender(<WatchPartyLifecycleStatus roomState="waiting" />);
      expect(getByText('WAITING')).toBeTruthy();

      rerender(<WatchPartyLifecycleStatus roomState="expired" />);
      expect(getByText('EXPIRED')).toBeTruthy();

      rerender(<WatchPartyLifecycleStatus roomState="closed" />);
      expect(getByText('CLOSED')).toBeTruthy();
    });
  });
});
