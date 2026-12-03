/**
 * Watch Party Day 5 Simulator Panel
 * DEV-only interactive panel for testing Day 5 lifecycle scenarios on the
 * Vega Virtual Device without a real backend transport.
 *
 * Shows up only when __DEV__ is true (debug builds).
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {TVFocusGuideView} from '@amazon-devices/react-native-kepler';

// ─── Props ────────────────────────────────────────────────────────────────────

export interface WatchPartyDay5SimulatorPanelProps {
  /** Called when the user taps "Simulate Host Left" */
  onSimulateHostLeft: () => void;
  /** Called when the user taps "Simulate Participant Left" */
  onSimulateParticipantLeft?: () => void;
  /** Called when the user taps "Simulate Room Closed" */
  onSimulateRoomClosed: () => void;
  /** Called when the user taps "Simulate Room Expired" */
  onSimulateRoomExpired: () => void;
  /** Called when the user taps "Simulate Reconnecting" */
  onSimulateReconnecting: () => void;
  /** Called when the user taps "Simulate Reconnect Exhausted" */
  onSimulateReconnectExhausted: () => void;
  /** Called when the user taps "Simulate Reconnect Success / Reset" */
  onSimulateReconnectSuccess: () => void;
}

// ─── Simulator button descriptor ─────────────────────────────────────────────

interface SimButton {
  key: string;
  label: string;
  description: string;
  color: string;
  handler: keyof WatchPartyDay5SimulatorPanelProps;
}

const SIM_BUTTONS: SimButton[] = [
  {
    key: 'host_left',
    label: '🚪 Host Left',
    description: 'Shows RoomClosed modal — "Host Has Left"',
    color: '#E05C5C',
    handler: 'onSimulateHostLeft',
  },
  {
    key: 'participant_left',
    label: '👋 Participant Left',
    description: 'Emits PARTICIPANT_LEFT event to Activity Feed',
    color: '#38BDF8',
    handler: 'onSimulateParticipantLeft',
  },
  {
    key: 'room_closed',
    label: '🔒 Room Closed',
    description: 'Shows RoomClosed modal — "Watch Party Ended"',
    color: '#D97706',
    handler: 'onSimulateRoomClosed',
  },
  {
    key: 'room_expired',
    label: '⏳ Room Expired',
    description: 'Shows RoomExpired modal',
    color: '#7C3AED',
    handler: 'onSimulateRoomExpired',
  },
  {
    key: 'reconnecting',
    label: '🔄 Reconnecting',
    description: 'Orange banner — "Reconnecting… Attempt 1"',
    color: '#D97706',
    handler: 'onSimulateReconnecting',
  },
  {
    key: 'reconnect_exhausted',
    label: '❌ Reconnect Exhausted',
    description: 'Red banner — "Unable to reconnect" + Retry button',
    color: '#E05C5C',
    handler: 'onSimulateReconnectExhausted',
  },
  {
    key: 'reconnect_success',
    label: '✅ Reset / Success',
    description: 'Clears all simulation state → banner hidden',
    color: '#16A34A',
    handler: 'onSimulateReconnectSuccess',
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export const WatchPartyDay5SimulatorPanel: React.FC<
  WatchPartyDay5SimulatorPanelProps
> = props => {
  const [expanded, setExpanded] = useState(false);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [lastTapped, setLastTapped] = useState<string | null>(null);

  const handleToggle = useCallback(() => setExpanded(prev => !prev), []);

  const handleSim = useCallback(
    (button: SimButton) => {
      setLastTapped(button.key);
      (props[button.handler] as (() => void) | undefined)?.();
      // Auto-clear the "last tapped" highlight after 1.5 s
      setTimeout(() => setLastTapped(null), 1500);
    },
    [props],
  );

  return (
    <View style={styles.root}>
      {/* ── Header / Toggle ── */}
      <TouchableOpacity
        style={[
          styles.headerBtn,
          focusedKey === '__toggle' && styles.headerBtnFocused,
        ]}
        onPress={handleToggle}
        onFocus={() => setFocusedKey('__toggle')}
        onBlur={() => setFocusedKey(null)}
        activeOpacity={0.75}
        hasTVPreferredFocus={false}
        accessible={true}
        accessibilityLabel={
          expanded ? 'Collapse Day 5 simulator' : 'Expand Day 5 simulator'
        }
        accessibilityRole="button">
        <Text style={styles.headerIcon}>⚙️</Text>
        <Text style={styles.headerTitle}>
          WatchParty Simulator {expanded ? '▲' : '▼'}
        </Text>
        <Text style={styles.headerHint}>DEV ONLY</Text>
      </TouchableOpacity>

      {/* ── Expanded Button Grid ── */}
      {expanded && (
        <TVFocusGuideView style={styles.gridGuide} autoFocus={false}>
          <ScrollView
            horizontal={false}
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}>
            {SIM_BUTTONS.map(btn => {
              const isFocused = focusedKey === btn.key;
              const isTapped = lastTapped === btn.key;
              return (
                <TouchableOpacity
                  key={btn.key}
                  style={[
                    styles.simBtn,
                    isFocused && styles.simBtnFocused,
                    isTapped && styles.simBtnTapped,
                  ]}
                  onPress={() => handleSim(btn)}
                  onFocus={() => setFocusedKey(btn.key)}
                  onBlur={() => setFocusedKey(null)}
                  activeOpacity={0.75}
                  accessible={true}
                  accessibilityLabel={btn.label}
                  accessibilityHint={btn.description}
                  accessibilityRole="button">
                  {/* Accent strip */}
                  <View style={[styles.accent, {backgroundColor: btn.color}]} />

                  <View style={styles.simBtnContent}>
                    <Text style={styles.simBtnLabel}>{btn.label}</Text>
                    <Text style={styles.simBtnDesc}>{btn.description}</Text>
                  </View>

                  {isTapped && (
                    <View style={styles.tappedBadge}>
                      <Text style={styles.tappedBadgeText}>✓ FIRED</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </TVFocusGuideView>
      )}
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    marginTop: 16,
    marginHorizontal: 12,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,160,0,0.6)',
    backgroundColor: 'rgba(18,18,24,0.95)',
  },

  // ── Header toggle button ──────────────────────────────────────────
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,140,0,0.18)',
  },
  headerBtnFocused: {
    backgroundColor: 'rgba(255,140,0,0.42)',
    borderRadius: 8,
  },
  headerIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  headerTitle: {
    color: '#FFAD33',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
    flex: 1,
  },
  headerHint: {
    color: '#FFAD3380',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    borderWidth: 1,
    borderColor: '#FFAD3350',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },

  // ── Scroll / grid ─────────────────────────────────────────────────
  gridGuide: {
    flexDirection: 'column',
  },
  scroll: {
    maxHeight: 360,
  },
  scrollContent: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },

  // ── Individual simulator button ───────────────────────────────────
  simBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1E26',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    minHeight: 56,
  },
  simBtnFocused: {
    borderColor: '#38BDF8',
    backgroundColor: '#1E2A38',
    shadowColor: '#38BDF8',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 0},
    elevation: 6,
  },
  simBtnTapped: {
    borderColor: '#16A34A',
    backgroundColor: '#132018',
  },
  accent: {
    width: 5,
    alignSelf: 'stretch',
  },
  simBtnContent: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  simBtnLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  simBtnDesc: {
    color: '#8B9CB5',
    fontSize: 11,
    lineHeight: 15,
  },
  tappedBadge: {
    marginRight: 10,
    backgroundColor: '#16A34A',
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  tappedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
