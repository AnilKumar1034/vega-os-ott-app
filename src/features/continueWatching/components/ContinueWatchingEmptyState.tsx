import React, {useState} from 'react';
import {Text, TouchableOpacity, View} from 'react-native';
import {styles} from '../styles/continueWatching.styles';

export interface ContinueWatchingEmptyStateProps {
  onBrowseContent: () => void;
  onFocus?: () => void;
  hasTVPreferredFocus?: boolean;
}

export const ContinueWatchingEmptyState = ({
  onBrowseContent,
  onFocus,
  hasTVPreferredFocus = true,
}: ContinueWatchingEmptyStateProps) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={styles.centerContainer} testID="cw-empty-state">
      <View style={styles.stateCard}>
        <View style={styles.stateIconBadge}>
          <Text style={styles.stateIconText}>▶</Text>
        </View>
        <Text style={styles.stateTitle}>Nothing to Continue Watching</Text>
        <Text style={styles.stateSubtitle}>
          Movies and episodes you start watching will appear here so you can
          pick up right where you left off.
        </Text>
        <TouchableOpacity
          style={[
            styles.primaryButton,
            isFocused && styles.primaryButtonFocused,
          ]}
          onFocus={() => {
            setIsFocused(true);
            onFocus?.();
          }}
          onBlur={() => setIsFocused(false)}
          onPress={onBrowseContent}
          focusable={true}
          hasTVPreferredFocus={hasTVPreferredFocus}
          activeOpacity={1}
          accessibilityRole="button"
          accessibilityLabel="Browse Content"
          testID="cw-browse-button">
          <Text
            style={[
              styles.primaryButtonText,
              isFocused && styles.primaryButtonTextFocused,
            ]}>
            Browse Content
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
