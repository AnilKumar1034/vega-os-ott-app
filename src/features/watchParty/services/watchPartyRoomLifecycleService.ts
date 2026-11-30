/**
 * Watch Party Room Lifecycle Service (Day 5)
 * Centralized state machine, validation rules, and lifecycle transitions for rooms.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {VALID_ROOM_LIFECYCLE_TRANSITIONS} from '../constants/watchPartyLifecycle.constants';
import {
  WatchPartyRoom,
  WatchPartyRoomStatus,
} from '../types/watchParty.types';
import {
  WatchPartyLifecycleAction,
  WatchPartyLifecycleValidationResult,
  WatchPartyRoomLifecycleState,
} from '../types/watchPartyLifecycle.types';

export class WatchPartyRoomLifecycleService {
  /**
   * Validates whether a room can transition from its current lifecycle state to the target state.
   */
  public static canTransitionRoomLifecycle(
    currentState: WatchPartyRoomLifecycleState,
    nextState: WatchPartyRoomLifecycleState,
  ): boolean {
    if (currentState === nextState) {
      return true; // Idempotent self-transition
    }
    const allowed = VALID_ROOM_LIFECYCLE_TRANSITIONS[currentState] || [];
    return allowed.includes(nextState);
  }

  /**
   * Maps existing WatchPartyRoomStatus to WatchPartyRoomLifecycleState.
   */
  public static mapStatusToLifecycleState(
    status: WatchPartyRoomStatus,
  ): WatchPartyRoomLifecycleState {
    switch (status) {
      case 'waiting':
        return 'waiting';
      case 'active':
        return 'active';
      case 'ended':
        return 'closed';
      case 'expired':
        return 'expired';
      default:
        return 'waiting';
    }
  }

  /**
   * Maps WatchPartyRoomLifecycleState to WatchPartyRoomStatus.
   */
  public static mapLifecycleStateToStatus(
    state: WatchPartyRoomLifecycleState,
  ): WatchPartyRoomStatus {
    switch (state) {
      case 'waiting':
      case 'created':
        return 'waiting';
      case 'active':
        return 'active';
      case 'closing':
      case 'closed':
        return 'ended';
      case 'expired':
        return 'expired';
      default:
        return 'waiting';
    }
  }

  /**
   * Transitions a room to a new lifecycle state if valid.
   */
  public static transitionRoomLifecycle(
    room: WatchPartyRoom,
    nextState: WatchPartyRoomLifecycleState,
  ): WatchPartyRoom {
    const currentState =
      WatchPartyRoomLifecycleService.mapStatusToLifecycleState(room.status);

    if (
      !WatchPartyRoomLifecycleService.canTransitionRoomLifecycle(
        currentState,
        nextState,
      )
    ) {
      throw new Error(
        `Invalid room lifecycle transition from '${currentState}' to '${nextState}'.`,
      );
    }

    const nextStatus =
      WatchPartyRoomLifecycleService.mapLifecycleStateToStatus(nextState);
    return {
      ...room,
      status: nextStatus,
    };
  }

  /**
   * Validates whether a room is in an eligible lifecycle state for a given user or playback action.
   */
  public static validateRoomForAction(
    room: WatchPartyRoom | null | undefined,
    action: WatchPartyLifecycleAction,
  ): WatchPartyLifecycleValidationResult {
    if (!room) {
      return {
        isValid: false,
        canProceed: false,
        reason: 'Watch Party room does not exist.',
      };
    }

    if (WatchPartyRoomLifecycleService.isRoomTerminated(room)) {
      return {
        isValid: false,
        canProceed: false,
        reason:
          room.status === 'expired'
            ? 'This watch party has expired.'
            : 'This watch party has already ended.',
      };
    }

    switch (action) {
      case 'start_playback':
        if (room.status !== 'waiting' && room.status !== 'active') {
          return {
            isValid: false,
            canProceed: false,
            reason: `Cannot start playback while room is in '${room.status}' state.`,
          };
        }
        break;
      case 'open_lobby':
      case 'create':
        break;
      case 'close':
      case 'expire':
      case 'host_depart':
        break;
    }

    return {isValid: true, canProceed: true};
  }

  /**
   * Evaluates if a room has passed its expiration deadline.
   */
  public static checkRoomExpiration(
    room: WatchPartyRoom,
    now: number = Date.now(),
  ): {isExpired: boolean; room: WatchPartyRoom} {
    if (room.status === 'expired') {
      return {isExpired: true, room};
    }

    if (room.expiresAt) {
      const expiresAtMs = new Date(room.expiresAt).getTime();
      if (!isNaN(expiresAtMs) && now >= expiresAtMs) {
        const expiredRoom = {
          ...room,
          status: 'expired' as const,
        };
        return {isExpired: true, room: expiredRoom};
      }
    }

    return {isExpired: false, room};
  }

  public static isRoomActive(room: WatchPartyRoom | null | undefined): boolean {
    return room?.status === 'active' || room?.status === 'waiting';
  }

  public static isRoomJoinable(
    room: WatchPartyRoom | null | undefined,
  ): boolean {
    if (!room) return false;
    return room.status === 'waiting' || room.status === 'active';
  }

  public static isRoomTerminated(
    room: WatchPartyRoom | null | undefined,
  ): boolean {
    if (!room) return true;
    return room.status === 'ended' || room.status === 'expired';
  }
}

export const canTransitionRoomLifecycle =
  WatchPartyRoomLifecycleService.canTransitionRoomLifecycle;
export const transitionRoomLifecycle =
  WatchPartyRoomLifecycleService.transitionRoomLifecycle;
export const mapStatusToLifecycleState =
  WatchPartyRoomLifecycleService.mapStatusToLifecycleState;
export const mapLifecycleStateToStatus =
  WatchPartyRoomLifecycleService.mapLifecycleStateToStatus;
export const validateRoomForAction =
  WatchPartyRoomLifecycleService.validateRoomForAction;
export const checkRoomExpiration =
  WatchPartyRoomLifecycleService.checkRoomExpiration;
export const isRoomActive = WatchPartyRoomLifecycleService.isRoomActive;
export const isRoomJoinable = WatchPartyRoomLifecycleService.isRoomJoinable;
export const isRoomTerminated = WatchPartyRoomLifecycleService.isRoomTerminated;

