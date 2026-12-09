/**
 * Watch Party Activity Feed Component (Day 4)
 * TV-optimized chronological activity list with loading, empty, error, and new-items states.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useCallback, useRef} from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../../../../utils/inputUtils';
import {WATCH_PARTY_ACTIVITY_TEST_IDS} from '../constants/watchPartyActivity.constants';
import {useWatchPartyActivityFeed} from '../hooks/useWatchPartyActivityFeed';
import {watchPartyEngagementMockTransport} from '../../services/watchPartyEngagementMockTransport';
import {
  WatchPartyActivityContext,
  WatchPartyActivityEntry,
} from '../types/watchPartyActivity.types';
import {WatchPartyActivityItem} from './WatchPartyActivityItem';

interface WatchPartyActivityFeedProps {
  context: WatchPartyActivityContext;
}

export const WatchPartyActivityFeed: React.FC<WatchPartyActivityFeedProps> = ({
  context,
}) => {
  const {
    activities,
    loading,
    error,
    hasNewItems,
    refresh,
    setBrowsingOlder,
    clearNewItems,
  } = useWatchPartyActivityFeed(context);

  const listRef = useRef<FlatList<WatchPartyActivityEntry>>(null);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
      const distanceFromBottom =
        contentSize.height - (contentOffset.y + layoutMeasurement.height);
      setBrowsingOlder(distanceFromBottom > 40);
    },
    [setBrowsingOlder],
  );

  const handleReturnToLatest = useCallback(() => {
    clearNewItems();
    if (activities.length > 0) {
      listRef.current?.scrollToEnd({animated: true});
    }
  }, [activities.length, clearNewItems]);

  const focusedButtonRef = useRef<'retry' | 'latest' | 'sim' | null>(null);

  useTVEventHandler((evt) => {
    if (!evt || !isKeyDown(evt.eventKeyAction)) return;
    if (isSelectEvent(evt.eventType?.toLowerCase())) {
      const btn = focusedButtonRef.current;
      if (btn === 'retry') {
        refresh();
      } else if (btn === 'latest') {
        handleReturnToLatest();
      } else if (btn === 'sim') {
        const now = new Date().toISOString();
        watchPartyEngagementMockTransport.simulateEvent({
          eventId: `sim-part-left-${Date.now()}`,
          eventType: 'activity_received',
          feature: 'activity_feed',
          roomId: context.roomId,
          roomSessionId: context.roomSessionId,
          participantId: 'sim-guest-1',
          eventTimestamp: now,
          correlationId: `sim-${Date.now()}`,
          schemaVersion: 1,
          source: 'mock',
          payload: {
            activityType: 'PARTICIPANT_LEFT',
            payload: {
              participantId: 'sim-guest-1',
              displayName: 'Alex',
              eventType: 'left',
              timestamp: now,
            },
          },
        });
      }
    }
  });

  return (
    <View style={styles.container} testID={WATCH_PARTY_ACTIVITY_TEST_IDS.activityPanel}>
      {loading && activities.length === 0 ? (
        <Text
          style={styles.statusText}
          testID={WATCH_PARTY_ACTIVITY_TEST_IDS.activityLoading}>
          Loading activity…
        </Text>
      ) : null}

      {error ? (
        <View
          style={styles.errorBox}
          testID={WATCH_PARTY_ACTIVITY_TEST_IDS.activityError}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={refresh} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <FlatList
        ref={listRef}
        data={activities}
        keyExtractor={item => item.activityId}
        style={styles.list}
        testID={WATCH_PARTY_ACTIVITY_TEST_IDS.activityList}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        renderItem={({item}) => (
          <WatchPartyActivityItem
            entry={item}
            currentParticipantId={context.participantId}
          />
        )}
        ListEmptyComponent={
          !loading && !error ? (
            <Text
              style={styles.statusText}
              testID={WATCH_PARTY_ACTIVITY_TEST_IDS.activityEmpty}>
              No party activity yet. Chat or react to get started!
            </Text>
          ) : null
        }
      />

      {hasNewItems ? (
        <TouchableOpacity
          onFocus={() => {
            focusedButtonRef.current = 'latest';
          }}
          onBlur={() => {
            focusedButtonRef.current = null;
          }}
          onPress={handleReturnToLatest}
          style={styles.newItemsBtn}
          testID={WATCH_PARTY_ACTIVITY_TEST_IDS.newItemsIndicator}>
          <Text style={styles.newItemsText}>↓ New activity</Text>
        </TouchableOpacity>
      ) : null}

      {__DEV__ ? (
        <TouchableOpacity
          onFocus={() => {
            focusedButtonRef.current = 'sim';
          }}
          onBlur={() => {
            focusedButtonRef.current = null;
          }}
          onPress={() => {
            const now = new Date().toISOString();
            watchPartyEngagementMockTransport.simulateEvent({
              eventId: `sim-part-left-${Date.now()}`,
              eventType: 'activity_received',
              feature: 'activity_feed',
              roomId: context.roomId,
              roomSessionId: context.roomSessionId,
              participantId: 'sim-guest-1',
              eventTimestamp: now,
              correlationId: `sim-${Date.now()}`,
              schemaVersion: 1,
              source: 'mock',
              payload: {
                activityType: 'PARTICIPANT_LEFT',
                payload: {
                  participantId: 'sim-guest-1',
                  displayName: 'Alex',
                  eventType: 'left',
                  timestamp: now,
                },
              },
            });
          }}
          style={styles.simBtn}
          testID="watch-party-activity-sim-participant-left">
          <Text style={styles.simBtnText}>👋 Sim Participant Left (DEV)</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    flex: 1,
    marginTop: 8,
  },
  statusText: {
    color: '#B8C0CC',
    fontSize: 13,
    paddingVertical: 16,
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    flex: 1,
    marginRight: 8,
  },
  retryBtn: {
    backgroundColor: '#354052',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  newItemsBtn: {
    alignSelf: 'center',
    backgroundColor: '#006F87',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    marginTop: 6,
  },
  newItemsText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  simBtn: {
    marginTop: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderColor: '#38BDF8',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  simBtnText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
});
