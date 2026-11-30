/**
 * Watch Party Reconnection Status Banner (Day 5)
 * Non-intrusive status notification for connection drops and reconnection attempts.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {colors} from '../../../theme/colors';
import {
  WATCH_PARTY_LIFECYCLE_MESSAGES,
  WATCH_PARTY_LIFECYCLE_TEST_IDS,
} from '../constants/watchPartyLifecycle.constants';
import {WatchPartyReconnectState} from '../types/watchPartyLifecycle.types';

export interface WatchPartyReconnectStatusProps {
  reconnectState: WatchPartyReconnectState;
  onRetry?: () => void;
}

export const WatchPartyReconnectStatus: React.FC<
  WatchPartyReconnectStatusProps
> = ({reconnectState, onRetry}) => {
  const [retryFocused, setRetryFocused] = React.useState(false);

  if (reconnectState.status === 'idle' || reconnectState.status === 'reconnected') {
    return null;
  }

  const isReconnecting = reconnectState.status === 'reconnecting';
  const isExhausted = reconnectState.status === 'exhausted';

  return (
    <View
      style={[
        styles.container,
        isExhausted ? styles.containerExhausted : styles.containerReconnecting,
      ]}
      testID={WATCH_PARTY_LIFECYCLE_TEST_IDS.reconnectStatusIndicator}>
      <View style={styles.content}>
        {isReconnecting && (
          <ActivityIndicator
            size="small"
            color="#FFFFFF"
            style={styles.spinner}
          />
        )}
        {isExhausted && <Text style={styles.warningIcon}>⚠️</Text>}
        <Text style={styles.messageText}>
          {isReconnecting
            ? `${WATCH_PARTY_LIFECYCLE_MESSAGES.RECONNECTING} (Attempt ${reconnectState.attempts})`
            : WATCH_PARTY_LIFECYCLE_MESSAGES.RECONNECT_EXHAUSTED}
        </Text>
      </View>

      {isExhausted && onRetry && (
        <TouchableOpacity
          style={[styles.retryButton, retryFocused && styles.retryButtonFocused]}
          onFocus={() => setRetryFocused(true)}
          onBlur={() => setRetryFocused(false)}
          onPress={onRetry}
          activeOpacity={0.8}
          testID={WATCH_PARTY_LIFECYCLE_TEST_IDS.reconnectRetryButton}>
          <Text style={styles.retryButtonText}>
            {WATCH_PARTY_LIFECYCLE_MESSAGES.RETRY_BUTTON}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 24,
    left: 40,
    right: 40,
    zIndex: 9999,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  containerReconnecting: {
    backgroundColor: 'rgba(217, 119, 6, 0.95)',
    borderColor: '#F59E0B',
    borderWidth: 1,
  },
  containerExhausted: {
    backgroundColor: 'rgba(220, 38, 38, 0.95)',
    borderColor: '#EF4444',
    borderWidth: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  spinner: {
    marginRight: 12,
  },
  warningIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  messageText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  retryButton: {
    marginLeft: 16,
    paddingVertical: 6,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  retryButtonFocused: {
    backgroundColor: '#FFFFFF',
    transform: [{scale: 1.05}],
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
