/**
 * Watch Party Activity Item Component (Day 4)
 * Compact TV-first row for Chat, Reaction, Participant, and System activities.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {WatchPartyActivityEntry} from '../types/watchPartyActivity.types';
import {formatActivityTimestamp} from '../utils/watchPartyActivityOrdering';

interface WatchPartyActivityItemProps {
  entry: WatchPartyActivityEntry;
  currentParticipantId?: string;
}

export const WatchPartyActivityItem: React.FC<WatchPartyActivityItemProps> =
  React.memo(({entry, currentParticipantId}) => {
    const isSelf =
      Boolean(currentParticipantId) &&
      entry.participantId === currentParticipantId;
    const timeText = formatActivityTimestamp(entry.eventTimestamp);

    if (entry.activityType === 'CHAT_MESSAGE') {
      return (
        <View
          style={[styles.row, isSelf && styles.ownRow]}
          testID={`activity-item-${entry.activityId}`}>
          <View style={styles.rowHeader}>
            <Text style={styles.actor}>
              💬 {isSelf ? 'You' : entry.payload.displayName}
            </Text>
            {timeText ? <Text style={styles.time}>{timeText}</Text> : null}
          </View>
          <Text style={styles.messageText} numberOfLines={3}>
            {entry.payload.messageText}
          </Text>
        </View>
      );
    }

    if (entry.activityType === 'EMOJI_REACTION') {
      const actor = isSelf
        ? 'You'
        : entry.payload.displayName || entry.participantDisplayName || 'Participant';
      return (
        <View
          style={[styles.row, styles.reactionRow]}
          testID={`activity-item-${entry.activityId}`}>
          <View style={styles.rowHeader}>
            <Text style={styles.actor}>
              {entry.payload.reactionValue} {actor} reacted
            </Text>
            {timeText ? <Text style={styles.time}>{timeText}</Text> : null}
          </View>
        </View>
      );
    }

    if (
      entry.activityType === 'PARTICIPANT_JOINED' ||
      entry.activityType === 'PARTICIPANT_LEFT'
    ) {
      const joined = entry.activityType === 'PARTICIPANT_JOINED';
      const roleSuffix = entry.payload.role === 'host' ? ' (Host)' : '';
      return (
        <View
          style={[styles.row, styles.systemRow]}
          testID={`activity-item-${entry.activityId}`}>
          <View style={styles.rowHeader}>
            <Text style={styles.systemText}>
              {joined ? '👋' : '🚪'} {entry.payload.displayName}
              {roleSuffix} {joined ? 'joined the party' : 'left the party'}
            </Text>
            {timeText ? <Text style={styles.time}>{timeText}</Text> : null}
          </View>
        </View>
      );
    }

    if (
      entry.activityType === 'POLL_PUBLISHED' ||
      entry.activityType === 'POLL_CLOSED' ||
      entry.activityType === 'POLL_EXPIRED'
    ) {
      const label =
        entry.activityType === 'POLL_PUBLISHED'
          ? '📊 New Poll:'
          : entry.activityType === 'POLL_CLOSED'
            ? `📊 Poll Closed (${entry.payload.totalVoteCount} votes):`
            : `⏱️ Poll Expired (${entry.payload.totalVoteCount} votes):`;
      return (
        <View
          style={[styles.row, styles.systemRow]}
          testID={`activity-item-${entry.activityId}`}>
          <View style={styles.rowHeader}>
            <Text style={styles.actor}>{label}</Text>
            {timeText ? <Text style={styles.time}>{timeText}</Text> : null}
          </View>
          <Text style={styles.messageText} numberOfLines={2}>
            {entry.payload.question}
          </Text>
        </View>
      );
    }

    if (
      entry.activityType === 'TRIVIA_SESSION_STARTED' ||
      entry.activityType === 'TRIVIA_QUESTION_PUBLISHED' ||
      entry.activityType === 'TRIVIA_SESSION_COMPLETED'
    ) {
      const label =
        entry.activityType === 'TRIVIA_SESSION_STARTED'
          ? '🎯 Trivia Started:'
          : entry.activityType === 'TRIVIA_QUESTION_PUBLISHED'
            ? '❓ Trivia Question:'
            : '🏆 Trivia Completed:';
      return (
        <View
          style={[styles.row, styles.systemRow]}
          testID={`activity-item-${entry.activityId}`}>
          <View style={styles.rowHeader}>
            <Text style={styles.actor}>{label}</Text>
            {timeText ? <Text style={styles.time}>{timeText}</Text> : null}
          </View>
          <Text style={styles.messageText} numberOfLines={2}>
            {entry.payload.title}
          </Text>
        </View>
      );
    }

    return (
      <View
        style={[styles.row, styles.systemRow]}
        testID={`activity-item-${entry.activityId}`}>
        <View style={styles.rowHeader}>
          <Text style={styles.systemText}>
            📢 {entry.payload.message}
          </Text>
          {timeText ? <Text style={styles.time}>{timeText}</Text> : null}
        </View>
      </View>
    );
  });

const styles = StyleSheet.create({
  row: {
    backgroundColor: '#1E2633',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  ownRow: {
    backgroundColor: '#153A4A',
  },
  reactionRow: {
    backgroundColor: '#232B3A',
  },
  systemRow: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderLeftWidth: 2,
    borderLeftColor: '#38BDF8',
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  actor: {
    color: '#00E5FF',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  time: {
    color: '#94A3B8',
    fontSize: 10,
  },
  messageText: {
    color: '#FFFFFF',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 17,
  },
  systemText: {
    color: '#E2E8F0',
    fontSize: 12,
    flex: 1,
  },
});
