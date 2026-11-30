/**
 * Watch Party Room Closed Dialog (Day 5)
 * TV-friendly modal presented when the host departs or the room is closed.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React from 'react';
import {Modal, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {TVFocusGuideView} from '@amazon-devices/react-native-kepler';
import {colors} from '../../../theme/colors';
import {
  WATCH_PARTY_LIFECYCLE_MESSAGES,
  WATCH_PARTY_LIFECYCLE_TEST_IDS,
} from '../constants/watchPartyLifecycle.constants';

export interface WatchPartyRoomClosedProps {
  visible: boolean;
  isHostDeparted?: boolean;
  onExit: () => void;
  customTitle?: string;
  customMessage?: string;
}

export const WatchPartyRoomClosed: React.FC<WatchPartyRoomClosedProps> = ({
  visible,
  isHostDeparted = false,
  onExit,
  customTitle,
  customMessage,
}) => {
  const [isFocused, setIsFocused] = React.useState(true);

  if (!visible) {
    return null;
  }

  const title =
    customTitle ||
    (isHostDeparted
      ? WATCH_PARTY_LIFECYCLE_MESSAGES.HOST_LEFT_TITLE
      : WATCH_PARTY_LIFECYCLE_MESSAGES.ROOM_CLOSED_TITLE);

  const message =
    customMessage ||
    (isHostDeparted
      ? WATCH_PARTY_LIFECYCLE_MESSAGES.HOST_LEFT_MESSAGE
      : WATCH_PARTY_LIFECYCLE_MESSAGES.ROOM_CLOSED_MESSAGE);

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onExit}>
      <View
        style={styles.overlay}
        testID={WATCH_PARTY_LIFECYCLE_TEST_IDS.roomClosedModal}>
        <TVFocusGuideView style={styles.card} autoFocus>
          <View style={styles.iconBadge}>
            <Text style={styles.iconText}>🚪</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <TouchableOpacity
            style={[styles.button, isFocused && styles.buttonFocused]}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onPress={onExit}
            activeOpacity={0.8}
            testID={WATCH_PARTY_LIFECYCLE_TEST_IDS.exitPartyButton}>
            <Text style={styles.buttonText}>
              {WATCH_PARTY_LIFECYCLE_MESSAGES.EXIT_BUTTON}
            </Text>
          </TouchableOpacity>
        </TVFocusGuideView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#1E232A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 32,
    alignItems: 'center',
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  iconText: {
    fontSize: 28,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary || '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary || '#9CA3AF',
    textAlign: 'center',
    marginBottom: 28,
  },
  button: {
    width: '100%',
    paddingVertical: 14,
    paddingHorizontal: 24,
    backgroundColor: '#374151',
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  buttonFocused: {
    backgroundColor: colors.focusedTint || '#00A8E1',
    borderColor: '#FFFFFF',
    transform: [{scale: 1.02}],
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
