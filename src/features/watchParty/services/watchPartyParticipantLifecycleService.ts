/**
 * Watch Party Participant Lifecycle Service (Day 5)
 * Manages participant connection transitions, membership validation,
 * disconnect handling, and host departure policies.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {VALID_PARTICIPANT_LIFECYCLE_TRANSITIONS} from '../constants/watchPartyLifecycle.constants';
import {
  WatchPartyParticipant,
  WatchPartyParticipantStatus,
  WatchPartyRoom,
} from '../types/watchParty.types';
import {
  WatchPartyDisconnectReason,
  WatchPartyParticipantLifecycleState,
} from '../types/watchPartyLifecycle.types';

export class WatchPartyParticipantLifecycleService {
  /**
   * Validates whether a participant can transition from current state to next state.
   */
  public static canTransitionParticipantLifecycle(
    currentState: WatchPartyParticipantLifecycleState,
    nextState: WatchPartyParticipantLifecycleState,
  ): boolean {
    if (currentState === nextState) {
      return true; // Idempotent self-transition
    }
    const allowed = VALID_PARTICIPANT_LIFECYCLE_TRANSITIONS[currentState] || [];
    return allowed.includes(nextState);
  }

  /**
   * Maps existing WatchPartyParticipantStatus to WatchPartyParticipantLifecycleState.
   */
  public static mapStatusToLifecycleState(
    status: WatchPartyParticipantStatus,
  ): WatchPartyParticipantLifecycleState {
    switch (status) {
      case 'connected':
        return 'connected';
      case 'disconnected':
        return 'disconnected';
      case 'reconnecting':
        return 'reconnecting';
      default:
        return 'joined';
    }
  }

  /**
   * Maps WatchPartyParticipantLifecycleState to WatchPartyParticipantStatus.
   */
  public static mapLifecycleStateToStatus(
    state: WatchPartyParticipantLifecycleState,
  ): WatchPartyParticipantStatus {
    switch (state) {
      case 'connected':
        return 'connected';
      case 'reconnecting':
      case 'connecting':
        return 'reconnecting';
      case 'disconnected':
      case 'leaving':
      case 'left':
      default:
        return 'disconnected';
    }
  }

  /**
   * Transitions a participant to a new lifecycle state if valid.
   */
  public static transitionParticipantLifecycle(
    participant: WatchPartyParticipant,
    nextState: WatchPartyParticipantLifecycleState,
  ): WatchPartyParticipant {
    const currentState =
      WatchPartyParticipantLifecycleService.mapStatusToLifecycleState(
        participant.status,
      );

    if (
      !WatchPartyParticipantLifecycleService.canTransitionParticipantLifecycle(
        currentState,
        nextState,
      )
    ) {
      throw new Error(
        `Invalid participant lifecycle transition from '${currentState}' to '${nextState}'.`,
      );
    }

    const nextStatus =
      WatchPartyParticipantLifecycleService.mapLifecycleStateToStatus(
        nextState,
      );
    return {
      ...participant,
      status: nextStatus,
    };
  }

  /**
   * Validates if a participant or profile is a member of the active room.
   */
  public static validateParticipantMembership(
    participants: WatchPartyParticipant[] | null | undefined,
    participantIdOrProfileId?: string,
  ): boolean {
    if (!participants || !participantIdOrProfileId) {
      return false;
    }
    const target = participantIdOrProfileId.trim();
    return participants.some(
      (p) =>
        p.id === target ||
        p.profileId === target ||
        p.userId === target,
    );
  }

  /**
   * Handles participant disconnection according to role-based policies.
   * If the departing participant is the HOST: Room terminates ('ended').
   * If the departing participant is a GUEST: Updates status to 'disconnected' without ending room.
   */
  public static handleParticipantDisconnect(
    room: WatchPartyRoom,
    participants: WatchPartyParticipant[],
    departingParticipantId: string,
    reason: WatchPartyDisconnectReason = 'unknown',
  ): {
    roomEnded: boolean;
    updatedRoom: WatchPartyRoom;
    updatedParticipants: WatchPartyParticipant[];
  } {
    const isHostDeparting =
      room.hostId === departingParticipantId ||
      room.hostProfileId === departingParticipantId ||
      participants.some(
        (p) =>
          (p.id === departingParticipantId ||
            p.profileId === departingParticipantId ||
            p.userId === departingParticipantId) &&
          p.isHost,
      );

    if (isHostDeparting) {
      // Host departure policy: terminate room
      const updatedRoom: WatchPartyRoom = {
        ...room,
        status: 'ended',
        participantCount: 0,
      };
      const updatedParticipants = participants.map((p) =>
        p.id === departingParticipantId ||
        p.profileId === departingParticipantId ||
        p.userId === departingParticipantId
          ? {...p, status: 'disconnected' as const}
          : p,
      );

      return {
        roomEnded: true,
        updatedRoom,
        updatedParticipants,
      };
    }

    // Guest departure policy: mark disconnected or remove
    const updatedParticipants = participants.map((p) => {
      if (
        p.id === departingParticipantId ||
        p.profileId === departingParticipantId ||
        p.userId === departingParticipantId
      ) {
        return {...p, status: 'disconnected' as const};
      }
      return p;
    });

    const activeCount = updatedParticipants.filter(
      (p) => p.status === 'connected',
    ).length;

    const updatedRoom: WatchPartyRoom = {
      ...room,
      participantCount: Math.max(1, activeCount),
    };

    return {
      roomEnded: false,
      updatedRoom,
      updatedParticipants,
    };
  }

  /**
   * Reconnects an existing participant, transitioning their status back to 'connected'.
   */
  public static handleParticipantReconnect(
    participants: WatchPartyParticipant[],
    participantId: string,
  ): WatchPartyParticipant[] {
    return participants.map((p) => {
      if (
        p.id === participantId ||
        p.profileId === participantId ||
        p.userId === participantId
      ) {
        return {...p, status: 'connected' as const};
      }
      return p;
    });
  }
}

export const canTransitionParticipantLifecycle =
  WatchPartyParticipantLifecycleService.canTransitionParticipantLifecycle;
export const transitionParticipantLifecycle =
  WatchPartyParticipantLifecycleService.transitionParticipantLifecycle;
export const validateParticipantMembership =
  WatchPartyParticipantLifecycleService.validateParticipantMembership;
export const handleParticipantDisconnect =
  WatchPartyParticipantLifecycleService.handleParticipantDisconnect;
export const handleParticipantReconnect =
  WatchPartyParticipantLifecycleService.handleParticipantReconnect;
export const mapStatusToParticipantLifecycleState =
  WatchPartyParticipantLifecycleService.mapStatusToLifecycleState;
export const mapParticipantLifecycleStateToStatus =
  WatchPartyParticipantLifecycleService.mapLifecycleStateToStatus;

