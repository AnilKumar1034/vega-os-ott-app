/**
 * Watch Party Unified Engagement Panel (Day 4)
 * Hosts Chat and Activity Feed tabs in a single TV-friendly side panel.
 * Keeps Chat mounted when switching to Activity so input & history are preserved.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Text, TouchableOpacity, View} from 'react-native';
import {
  TVFocusGuideView,
  useTVEventHandler,
} from '@amazon-devices/react-native-kepler';
import {isBackEvent, isKeyDown, isSelectEvent} from '../../../../utils/inputUtils';
import {analyticsService} from '../../../../analytics';
import {WatchPartyChatPanel} from '../chat/components/WatchPartyChatPanel';
import {WatchPartyEngagementContext} from '../types/watchPartyEngagement.types';
import {WatchPartyActivityFeed} from '../activity/components/WatchPartyActivityFeed';
import {WATCH_PARTY_ACTIVITY_TEST_IDS} from '../activity/constants/watchPartyActivity.constants';
import {WatchPartyEngagementTab} from '../activity/types/watchPartyActivity.types';
import {WatchPartyPollPanel} from '../polls/components/WatchPartyPollPanel';
import {WatchPartyTriviaPanel} from '../trivia/components/WatchPartyTriviaPanel';
import {styles} from './WatchPartyEngagementPanel.styles';

interface WatchPartyEngagementPanelProps {
  context: WatchPartyEngagementContext;
  displayName: string;
  initialTab?: WatchPartyEngagementTab;
  onClose: () => void;
}

export const WatchPartyEngagementPanel: React.FC<WatchPartyEngagementPanelProps> = ({
  context,
  displayName,
  initialTab = 'CHAT',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<WatchPartyEngagementTab>(initialTab);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  useEffect(() => {
    analyticsService
      .track('watch_party_engagement_panel_opened' as any, {
        role: context.participantRole,
        initial_tab: initialTab,
      })
      .catch(() => {});

    return () => {
      analyticsService
        .track('watch_party_engagement_panel_closed' as any, {
          role: context.participantRole,
        })
        .catch(() => {});
    };
  }, [context.participantRole, initialTab]);

  const handleSelectTab = useCallback(
    (tab: WatchPartyEngagementTab) => {
      setActiveTab(tab);
      analyticsService
        .track('watch_party_engagement_tab_selected' as any, {
          tab,
          role: context.participantRole,
        })
        .catch(() => {});
      if (tab === 'ACTIVITY') {
        analyticsService
          .track('watch_party_activity_feed_opened' as any, {
            role: context.participantRole,
          })
          .catch(() => {});
      } else {
        analyticsService
          .track('watch_party_activity_feed_closed' as any, {
            role: context.participantRole,
          })
          .catch(() => {});
      }
    },
    [context.participantRole],
  );

  const focusedKeyRef = useRef<string | null>(null);
  focusedKeyRef.current = focusedKey;

  useTVEventHandler((evt) => {
    if (!evt) return;
    if (!isKeyDown(evt.eventKeyAction)) return;
    const type = evt.eventType?.toLowerCase();
    if (isBackEvent(type)) {
      onClose();
      return;
    }
    if (isSelectEvent(type)) {
      const key = focusedKeyRef.current;
      if (key === 'close') {
        onClose();
      } else if (key === 'chat') {
        handleSelectTab('CHAT');
      } else if (key === 'activity') {
        handleSelectTab('ACTIVITY');
      } else if (key === 'polls') {
        handleSelectTab('POLLS');
      } else if (key === 'trivia') {
        handleSelectTab('TRIVIA');
      }
    }
  });

  return (
    <TVFocusGuideView
      style={styles.panel}
      autoFocus
      testID={WATCH_PARTY_ACTIVITY_TEST_IDS.engagementPanel}>
      <View style={styles.header}>
        <Text style={styles.title}>Watch Party</Text>
        <TouchableOpacity
          onPress={onClose}
          onFocus={() => setFocusedKey('close')}
          onBlur={() => setFocusedKey(null)}
          style={[
            styles.closeButton,
            focusedKey === 'close' && styles.closeButtonFocused,
          ]}
          testID={WATCH_PARTY_ACTIVITY_TEST_IDS.closeButton}
          accessibilityLabel="Close engagement panel"
          accessibilityRole="button">
          <Text style={styles.closeText}>Close</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabRow}>
        <TouchableOpacity
          onPress={() => handleSelectTab('CHAT')}
          onFocus={() => setFocusedKey('chat')}
          onBlur={() => setFocusedKey(null)}
          style={[
            styles.tabButton,
            activeTab === 'CHAT' && styles.tabButtonActive,
            focusedKey === 'chat' && styles.tabButtonFocused,
          ]}
          testID={WATCH_PARTY_ACTIVITY_TEST_IDS.chatTab}
          accessibilityRole="tab"
          accessibilityState={{selected: activeTab === 'CHAT'}}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'CHAT' && styles.tabTextActive,
            ]}>
            Chat
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleSelectTab('ACTIVITY')}
          onFocus={() => setFocusedKey('activity')}
          onBlur={() => setFocusedKey(null)}
          style={[
            styles.tabButton,
            activeTab === 'ACTIVITY' && styles.tabButtonActive,
            focusedKey === 'activity' && styles.tabButtonFocused,
          ]}
          testID={WATCH_PARTY_ACTIVITY_TEST_IDS.activityTab}
          accessibilityRole="tab"
          accessibilityState={{selected: activeTab === 'ACTIVITY'}}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'ACTIVITY' && styles.tabTextActive,
            ]}>
            Activity
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleSelectTab('POLLS')}
          onFocus={() => setFocusedKey('polls')}
          onBlur={() => setFocusedKey(null)}
          style={[
            styles.tabButton,
            activeTab === 'POLLS' && styles.tabButtonActive,
            focusedKey === 'polls' && styles.tabButtonFocused,
          ]}
          testID="watch-party-polls-tab"
          accessibilityRole="tab"
          accessibilityState={{selected: activeTab === 'POLLS'}}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'POLLS' && styles.tabTextActive,
            ]}>
            Polls
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleSelectTab('TRIVIA')}
          onFocus={() => setFocusedKey('trivia')}
          onBlur={() => setFocusedKey(null)}
          style={[
            styles.tabButton,
            activeTab === 'TRIVIA' && styles.tabButtonActive,
            focusedKey === 'trivia' && styles.tabButtonFocused,
          ]}
          testID="watch-party-trivia-tab"
          accessibilityRole="tab"
          accessibilityState={{selected: activeTab === 'TRIVIA'}}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'TRIVIA' && styles.tabTextActive,
            ]}>
            Trivia
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        <View
          style={activeTab === 'CHAT' ? styles.visiblePane : styles.hiddenPane}>
          <WatchPartyChatPanel
            context={context}
            displayName={displayName}
            onClose={onClose}
            embedded
          />
        </View>
        {activeTab === 'ACTIVITY' ? (
          <View style={styles.visiblePane}>
            <WatchPartyActivityFeed context={context} />
          </View>
        ) : null}
        {activeTab === 'POLLS' ? (
          <View style={styles.visiblePane}>
            <WatchPartyPollPanel context={context} />
          </View>
        ) : null}
        {activeTab === 'TRIVIA' ? (
          <View style={styles.visiblePane}>
            <WatchPartyTriviaPanel context={context} />
          </View>
        ) : null}
      </View>
    </TVFocusGuideView>
  );
};
