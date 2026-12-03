/**
 * Watch Party Activity Event Aggregator (Day 4)
 * Pure mapping layer projecting validated engagement events into activity entries.
 * Does not store chat/reaction state or trigger side effects.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {WatchPartyChatMessage} from '../../chat/types/watchPartyChat.types';
import {WatchPartyReaction} from '../../reactions/types/watchPartyReaction.types';
import {validateReaction} from '../../reactions/utils/watchPartyReactionValidation';
import {WatchPartyEngagementEvent} from '../../types/watchPartyEngagementEvent.types';
import {
  WatchPartyActivityEntry,
  WatchPartyParticipantActivityPayload,
  WatchPartySystemActivityPayload,
} from '../types/watchPartyActivity.types';
import {validateActivityEntry} from '../utils/watchPartyActivityValidation';

export const mapEngagementEventToActivity = (
  event: WatchPartyEngagementEvent,
): WatchPartyActivityEntry | null => {
  if (!event || !event.eventId || !event.roomId || !event.roomSessionId) {
    return null;
  }

  if (event.eventType === 'chat_message_received' && event.feature === 'chat') {
    const msg = event.payload as WatchPartyChatMessage | undefined;
    if (
      !msg ||
      !msg.messageId ||
      !msg.messageText ||
      msg.deliveryStatus === 'failed' ||
      msg.roomId !== event.roomId ||
      msg.roomSessionId !== event.roomSessionId
    ) {
      return null;
    }

    const entry: WatchPartyActivityEntry = {
      activityId: `act_chat_${msg.messageId}`,
      sourceEventId: event.eventId,
      activityType: 'CHAT_MESSAGE',
      roomId: event.roomId,
      roomSessionId: event.roomSessionId,
      participantId: msg.participantId,
      participantDisplayName: msg.displayName,
      createdAt: msg.createdAt || event.eventTimestamp,
      eventTimestamp: event.eventTimestamp || msg.createdAt,
      eventSequence: event.eventSequence,
      correlationId: event.correlationId,
      payload: {
        messageId: msg.messageId,
        participantId: msg.participantId,
        displayName: msg.displayName,
        messageText: msg.messageText,
        createdAt: msg.createdAt,
        deliveryStatus: msg.deliveryStatus,
      },
    };
    return validateActivityEntry(entry) ? null : entry;
  }

  if (event.eventType === 'reaction_received' && event.feature === 'reactions') {
    const reaction = event.payload as WatchPartyReaction | undefined;
    if (
      !reaction ||
      validateReaction(reaction) ||
      reaction.deliveryStatus === 'failed' ||
      reaction.roomId !== event.roomId ||
      reaction.roomSessionId !== event.roomSessionId
    ) {
      return null;
    }

    const entry: WatchPartyActivityEntry = {
      activityId: `act_react_${reaction.reactionId}`,
      sourceEventId: event.eventId,
      activityType: 'EMOJI_REACTION',
      roomId: event.roomId,
      roomSessionId: event.roomSessionId,
      participantId: reaction.participantId,
      createdAt: reaction.createdAt || event.eventTimestamp,
      eventTimestamp: event.eventTimestamp || reaction.createdAt,
      eventSequence: event.eventSequence,
      correlationId: event.correlationId,
      payload: {
        reactionId: reaction.reactionId,
        participantId: reaction.participantId,
        reactionType: reaction.reactionType,
        reactionValue: reaction.reactionValue,
        eventTimestamp: reaction.createdAt || event.eventTimestamp,
      },
    };
    return validateActivityEntry(entry) ? null : entry;
  }

  if (
    event.feature === 'polls' &&
    (event.eventType === 'poll_published' ||
      event.eventType === 'poll_closed' ||
      event.eventType === 'poll_expired')
  ) {
    const poll = event.payload as
      | {
          pollId?: string;
          question?: string;
          pollStatus?: 'ACTIVE' | 'CLOSED' | 'EXPIRED';
          totalVoteCount?: number;
          createdByParticipantId?: string;
          roomId?: string;
          roomSessionId?: string;
        }
      | undefined;
    if (
      !poll ||
      !poll.pollId ||
      !poll.question ||
      poll.roomId !== event.roomId ||
      poll.roomSessionId !== event.roomSessionId
    ) {
      return null;
    }

    const activityType =
      event.eventType === 'poll_published'
        ? 'POLL_PUBLISHED'
        : event.eventType === 'poll_closed'
          ? 'POLL_CLOSED'
          : 'POLL_EXPIRED';

    const entry: WatchPartyActivityEntry = {
      activityId: `act_${activityType.toLowerCase()}_${poll.pollId}`,
      sourceEventId: event.eventId,
      activityType,
      roomId: event.roomId,
      roomSessionId: event.roomSessionId,
      participantId: poll.createdByParticipantId ?? event.participantId,
      createdAt: event.eventTimestamp,
      eventTimestamp: event.eventTimestamp,
      eventSequence: event.eventSequence,
      correlationId: event.correlationId,
      payload: {
        pollId: poll.pollId,
        question: poll.question,
        pollStatus: poll.pollStatus ?? 'ACTIVE',
        totalVoteCount: poll.totalVoteCount ?? 0,
        timestamp: event.eventTimestamp,
      },
    };
    return validateActivityEntry(entry) ? null : entry;
  }

  if (event.eventType === 'activity_received') {
    const raw = event.payload as Partial<WatchPartyActivityEntry> | undefined;
    if (!raw || !raw.activityType || !raw.payload) {
      return null;
    }

    if (
      raw.activityType === 'PARTICIPANT_JOINED' ||
      raw.activityType === 'PARTICIPANT_LEFT'
    ) {
      const p = raw.payload as WatchPartyParticipantActivityPayload;
      if (!p.participantId || !p.displayName) return null;
      const entry: WatchPartyActivityEntry = {
        activityId: raw.activityId || `act_part_${event.eventId}`,
        sourceEventId: event.eventId,
        activityType: raw.activityType,
        roomId: event.roomId,
        roomSessionId: event.roomSessionId,
        participantId: p.participantId,
        participantDisplayName: p.displayName,
        createdAt: p.timestamp || event.eventTimestamp,
        eventTimestamp: event.eventTimestamp || p.timestamp,
        eventSequence: event.eventSequence,
        correlationId: event.correlationId,
        payload: p,
      };
      return validateActivityEntry(entry) ? null : entry;
    }

    if (
      raw.activityType === 'HOST_ANNOUNCEMENT' ||
      raw.activityType === 'ROOM_SYSTEM_EVENT'
    ) {
      const s = raw.payload as WatchPartySystemActivityPayload;
      if (!s.message) return null;
      const entry: WatchPartyActivityEntry = {
        activityId: raw.activityId || `act_sys_${event.eventId}`,
        sourceEventId: event.eventId,
        activityType: raw.activityType,
        roomId: event.roomId,
        roomSessionId: event.roomSessionId,
        participantId: event.participantId,
        createdAt: s.timestamp || event.eventTimestamp,
        eventTimestamp: event.eventTimestamp || s.timestamp,
        eventSequence: event.eventSequence,
        correlationId: event.correlationId,
        payload: s,
      };
      return validateActivityEntry(entry) ? null : entry;
    }
  }

  return null;
};
