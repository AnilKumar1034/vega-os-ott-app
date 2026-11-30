/**
 * Watch Party Lifecycle & Resilience Hook (Day 5)
 * Coordinates AppState transitions, profile context changes, room expiration,
 * host departure events, participant reconnects, and graceful teardown.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, AppStateStatus} from 'react-native';
import {analyticsService, AnalyticsEvents} from '../../../analytics';
import {useProfile} from '../../../profiles/hooks/useProfile';
import {watchPartyApi} from '../services/watchPartyApi';
import {WatchPartyCleanupService} from '../services/watchPartyCleanupService';
import {WatchPartyReconnectService} from '../services/watchPartyReconnectService';
import {
  checkRoomExpiration,
  isRoomTerminated,
} from '../services/watchPartyRoomLifecycleService';
import {WatchPartySyncEngine} from '../services/watchPartySyncEngine';
import {WatchPartySyncTransport} from '../services/watchPartySyncTransport';
import {WatchPartyRoom} from '../types/watchParty.types';
import {
  WatchPartyDisconnectReason,
  WatchPartyParticipantLifecycleState,
  WatchPartyReconnectConfig,
  WatchPartyReconnectState,
  WatchPartyRoomLifecycleState,
} from '../types/watchPartyLifecycle.types';
import {WatchPartySyncEvent} from '../types/watchPartySync.types';

export interface UseWatchPartyLifecycleProps {
  room?: WatchPartyRoom | null;
  participantId?: string;
  isHost?: boolean;
  transport?: WatchPartySyncTransport | null;
  syncEngine?: WatchPartySyncEngine | null;
  reconnectConfig?: Partial<WatchPartyReconnectConfig>;
  onHostLeft?: () => void;
  onRoomClosed?: () => void;
  onRoomExpired?: () => void;
  onReconnected?: () => void;
  onDisconnected?: (reason: WatchPartyDisconnectReason) => void;
}

export interface UseWatchPartyLifecycleReturn {
  roomLifecycleState: WatchPartyRoomLifecycleState;
  participantLifecycleState: WatchPartyParticipantLifecycleState;
  reconnectState: WatchPartyReconnectState;
  isRoomClosed: boolean;
  isRoomExpired: boolean;
  isHostDeparted: boolean;
  isReconnecting: boolean;
  reconnect: () => Promise<boolean>;
  exitParty: (reason?: WatchPartyDisconnectReason) => Promise<void>;
}

export function useWatchPartyLifecycle({
  room,
  participantId,
  isHost = false,
  transport,
  syncEngine,
  reconnectConfig,
  onHostLeft,
  onRoomClosed,
  onRoomExpired,
  onReconnected,
  onDisconnected,
}: UseWatchPartyLifecycleProps): UseWatchPartyLifecycleReturn {
  const {activeProfile} = useProfile();
  const initialProfileIdRef = useRef<string | undefined>(activeProfile?.id);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  // Lifecycle states
  const [roomLifecycleState, setRoomLifecycleState] =
    useState<WatchPartyRoomLifecycleState>(() => {
      if (!room) return 'closed';
      if (room.status === 'ended') return 'closed';
      if (checkRoomExpiration(room).isExpired) return 'expired';
      return room.status === 'active' || room.status === 'paused'
        ? 'active'
        : 'waiting';
    });

  const [participantLifecycleState, setParticipantLifecycleState] =
    useState<WatchPartyParticipantLifecycleState>('connected');

  const [isRoomClosed, setIsRoomClosed] = useState<boolean>(() => {
    return Boolean(room?.status === 'ended');
  });

  const [isRoomExpired, setIsRoomExpired] = useState<boolean>(() => {
    return Boolean(room && checkRoomExpiration(room).isExpired);
  });

  const [isHostDeparted, setIsHostDeparted] = useState<boolean>(false);

  // Reconnect service instance
  const reconnectServiceRef = useRef<WatchPartyReconnectService | null>(null);
  if (!reconnectServiceRef.current) {
    reconnectServiceRef.current = new WatchPartyReconnectService(
      reconnectConfig,
      room?.id,
    );
  }

  const [reconnectState, setReconnectState] = useState<WatchPartyReconnectState>(
    reconnectServiceRef.current.getState(),
  );

  // Subscribe to reconnect service state changes
  useEffect(() => {
    const service = reconnectServiceRef.current;
    if (!service) return;
    const unsubscribe = service.subscribe(state => {
      setReconnectState(state);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Update room state when incoming room prop changes
  useEffect(() => {
    if (!room) {
      setRoomLifecycleState('closed');
      return;
    }

    if (room.status === 'ended') {
      setIsRoomClosed(true);
      setRoomLifecycleState('closed');
      return;
    }

    if (checkRoomExpiration(room).isExpired) {
      setIsRoomExpired(true);
      setRoomLifecycleState('expired');
      return;
    }

    setRoomLifecycleState(
      room.status === 'active' || room.status === 'paused'
        ? 'active'
        : 'waiting',
    );
  }, [room]);

  // Periodic expiration checker (every 15s)
  useEffect(() => {
    if (!room || isRoomExpired || isRoomClosed) return;

    const intervalId = setInterval(() => {
      if (checkRoomExpiration(room).isExpired) {
        setIsRoomExpired(true);
        setRoomLifecycleState('expired');
        reconnectServiceRef.current?.cancelReconnect();

        analyticsService
          .track(AnalyticsEvents.WATCH_PARTY_ROOM_EXPIRED as any, {
            roomId: room.id,
            expiresAt: room.expiresAt,
          })
          .catch(() => {});

        onRoomExpired?.();
      }
    }, 15000);

    return () => {
      clearInterval(intervalId);
    };
  }, [room, isRoomExpired, isRoomClosed, onRoomExpired]);

  // Handle transport sync events for room termination or host departure
  useEffect(() => {
    if (!transport || !room?.id) return;

    const handleSyncEvent = (event: WatchPartySyncEvent) => {
      if (event.type === 'ROOM_CLOSED') {
        const payload = event.payload as any;
        const hostLeft = payload?.reason === 'host_left' || !isHost;
        setIsRoomClosed(true);
        setRoomLifecycleState('closed');
        reconnectServiceRef.current?.cancelReconnect();

        if (hostLeft) {
          setIsHostDeparted(true);
          analyticsService
            .track(AnalyticsEvents.WATCH_PARTY_HOST_LEFT as any, {
              roomId: room.id,
              hostId: room.hostId,
            })
            .catch(() => {});
          onHostLeft?.();
        } else {
          analyticsService
            .track(AnalyticsEvents.WATCH_PARTY_ROOM_CLOSED as any, {
              roomId: room.id,
              reason: payload?.reason || 'room_closed',
            })
            .catch(() => {});
          onRoomClosed?.();
        }
      }
    };

    const unsubscribe = transport.subscribe(room.id, handleSyncEvent);
    return () => {
      unsubscribe();
    };
  }, [transport, room?.id, room?.hostId, isHost, onHostLeft, onRoomClosed]);

  // Handle AppState (Background / Foreground)
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      const prevAppState = appStateRef.current;
      appStateRef.current = nextAppState;

      if (
        prevAppState === 'active' &&
        (nextAppState === 'background' || nextAppState === 'inactive')
      ) {
        // App moving to background
        setParticipantLifecycleState('disconnected');
        onDisconnected?.('app_backgrounded');

        if (room?.id) {
          analyticsService
            .track(AnalyticsEvents.WATCH_PARTY_PARTICIPANT_DISCONNECTED as any, {
              roomId: room.id,
              participantId: participantId || activeProfile?.id,
              reason: 'app_backgrounded',
            })
            .catch(() => {});
        }
      } else if (
        (prevAppState === 'background' || prevAppState === 'inactive') &&
        nextAppState === 'active'
      ) {
        // App returning to foreground: validate room state and re-sync
        if (!room?.id || isRoomClosed || isRoomExpired) return;

        try {
          const res = await watchPartyApi.getRoomDetails(room.id);
          const latestRoom = res.data;
          if (!latestRoom || isRoomTerminated(latestRoom)) {
            setIsRoomClosed(true);
            setRoomLifecycleState('closed');
            if (latestRoom?.status === 'ended' && !isHost) {
              setIsHostDeparted(true);
              onHostLeft?.();
            } else {
              onRoomClosed?.();
            }
            return;
          }

          if (checkRoomExpiration(latestRoom).isExpired) {
            setIsRoomExpired(true);
            setRoomLifecycleState('expired');
            onRoomExpired?.();
            return;
          }

          // Room is healthy, update participant state
          setParticipantLifecycleState('connected');
          if (transport) {
            await transport.connect(room.id);
          }
          analyticsService
            .track(AnalyticsEvents.WATCH_PARTY_PARTICIPANT_RECONNECTED as any, {
              roomId: room.id,
              participantId: participantId || activeProfile?.id,
              trigger: 'app_foregrounded',
            })
            .catch(() => {});
          onReconnected?.();
        } catch {
          // If fetching room fails, initiate reconnect attempt
          attemptReconnect();
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription?.remove();
    };
  }, [
    room?.id,
    isRoomClosed,
    isRoomExpired,
    isHost,
    participantId,
    activeProfile?.id,
    transport,
    onDisconnected,
    onHostLeft,
    onRoomClosed,
    onRoomExpired,
    onReconnected,
  ]);

  // Profile Change / Logout Guard: Prevents cross-profile room leakage
  useEffect(() => {
    if (!initialProfileIdRef.current) {
      initialProfileIdRef.current = activeProfile?.id;
      return;
    }

    if (activeProfile?.id && activeProfile.id !== initialProfileIdRef.current) {
      // Profile was switched while inside watch party!
      WatchPartyCleanupService.cleanup({
        roomId: room?.id,
        participantId: initialProfileIdRef.current,
        reason: 'profile_switched',
        transport,
        syncEngine,
        reconnectService: reconnectServiceRef.current,
      }).catch(() => {});

      setIsRoomClosed(true);
      setRoomLifecycleState('closed');
      setParticipantLifecycleState('left');
      onRoomClosed?.();
    } else if (!activeProfile) {
      // User logged out
      WatchPartyCleanupService.cleanup({
        roomId: room?.id,
        reason: 'auth_changed',
        transport,
        syncEngine,
        reconnectService: reconnectServiceRef.current,
      }).catch(() => {});

      setIsRoomClosed(true);
      setRoomLifecycleState('closed');
      setParticipantLifecycleState('left');
      onRoomClosed?.();
    }
  }, [activeProfile, room?.id, transport, syncEngine, onRoomClosed]);

  // Execute Reconnection attempt
  const attemptReconnect = useCallback(async (): Promise<boolean> => {
    const service = reconnectServiceRef.current;
    if (!service || !room?.id) return false;

    setParticipantLifecycleState('reconnecting');

    const success = await service.startReconnect(async () => {
      try {
        const res = await watchPartyApi.getRoomDetails(room.id);
        const latestRoom = res.data;
        if (!latestRoom || isRoomTerminated(latestRoom)) {
          setIsRoomClosed(true);
          setRoomLifecycleState('closed');
          return false;
        }
        if (checkRoomExpiration(latestRoom).isExpired) {
          setIsRoomExpired(true);
          setRoomLifecycleState('expired');
          return false;
        }

        if (transport) {
          await transport.connect(room.id);
        }

        return true;
      } catch {
        return false;
      }
    });

    if (success) {
      setParticipantLifecycleState('connected');
      onReconnected?.();
    } else {
      setParticipantLifecycleState('disconnected');
    }

    return success;
  }, [room?.id, transport, onReconnected]);

  // Manual Reconnect handler (e.g. from UI "Retry" button)
  const reconnect = useCallback(async (): Promise<boolean> => {
    reconnectServiceRef.current?.reset();
    return attemptReconnect();
  }, [attemptReconnect]);

  // Graceful exit party function
  const exitParty = useCallback(
    async (reason: WatchPartyDisconnectReason = 'manual_leave'): Promise<void> => {
      setParticipantLifecycleState('leaving');
      reconnectServiceRef.current?.cancelReconnect();

      await WatchPartyCleanupService.cleanup({
        roomId: room?.id,
        participantId: participantId || activeProfile?.id,
        reason,
        transport,
        syncEngine,
        reconnectService: reconnectServiceRef.current,
      });

      setParticipantLifecycleState('left');
    },
    [room?.id, participantId, activeProfile?.id, transport, syncEngine],
  );

  // Teardown on unmount
  useEffect(() => {
    return () => {
      reconnectServiceRef.current?.destroy();
    };
  }, []);

  return {
    roomLifecycleState,
    participantLifecycleState,
    reconnectState,
    isRoomClosed,
    isRoomExpired,
    isHostDeparted,
    isReconnecting: reconnectState.status === 'reconnecting',
    reconnect,
    exitParty,
  };
}
