/**
 * Watch Party Lifecycle Status Badge (Day 5)
 * Visual indicator of room lifecycle status with TV styling.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {WATCH_PARTY_LIFECYCLE_TEST_IDS} from '../constants/watchPartyLifecycle.constants';
import {
  WatchPartyParticipantLifecycleState,
  WatchPartyRoomLifecycleState,
} from '../types/watchPartyLifecycle.types';

export interface WatchPartyLifecycleStatusProps {
  roomState: WatchPartyRoomLifecycleState;
  participantState?: WatchPartyParticipantLifecycleState;
}

export const WatchPartyLifecycleStatus: React.FC<
  WatchPartyLifecycleStatusProps
> = ({roomState, participantState}) => {
  const getBadgeStyle = () => {
    switch (roomState) {
      case 'active':
        return {
          bgColor: 'rgba(34, 197, 94, 0.15)',
          borderColor: 'rgba(34, 197, 94, 0.4)',
          textColor: '#4ADE80',
          label: 'ACTIVE',
        };
      case 'waiting':
        return {
          bgColor: 'rgba(59, 130, 246, 0.15)',
          borderColor: 'rgba(59, 130, 246, 0.4)',
          textColor: '#60A5FA',
          label: 'WAITING',
        };
      case 'closing':
        return {
          bgColor: 'rgba(245, 158, 11, 0.15)',
          borderColor: 'rgba(245, 158, 11, 0.4)',
          textColor: '#FBBF24',
          label: 'CLOSING',
        };
      case 'expired':
        return {
          bgColor: 'rgba(239, 68, 68, 0.15)',
          borderColor: 'rgba(239, 68, 68, 0.4)',
          textColor: '#F87171',
          label: 'EXPIRED',
        };
      case 'closed':
      default:
        return {
          bgColor: 'rgba(107, 114, 128, 0.2)',
          borderColor: 'rgba(107, 114, 128, 0.4)',
          textColor: '#9CA3AF',
          label: 'CLOSED',
        };
    }
  };

  const badge = getBadgeStyle();

  return (
    <View
      style={[
        styles.badge,
        {backgroundColor: badge.bgColor, borderColor: badge.borderColor},
      ]}
      testID={WATCH_PARTY_LIFECYCLE_TEST_IDS.lifecycleStatusBadge}>
      <View style={[styles.dot, {backgroundColor: badge.textColor}]} />
      <Text style={[styles.text, {color: badge.textColor}]}>
        {badge.label}
        {participantState === 'reconnecting' ? ' (RECONNECTING)' : ''}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
