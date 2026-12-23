/**
 * NotificationCard Component (Day 3)
 * TV-friendly notification row with unread indicator, focus ring, and delete action.
 * Uses TouchableOpacity + focusable + useTVEventHandler for Vega OS remote support.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {memo, useState} from 'react';
import {Text, TouchableOpacity, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {isKeyDown, isSelectEvent} from '../../../utils/inputUtils';
import {AppNotification} from '../types/notification.types';
import {
  formatNotificationRelativeTime,
  getNotificationCategoryLabel,
  getNotificationIconGlyph,
} from '../utils/notificationPresentation';
import {styles} from '../styles/notificationCenter.styles';

export interface NotificationCardProps {
  notification: AppNotification;
  disabled?: boolean;
  hasTVPreferredFocus?: boolean;
  onFocus?: () => void;
  onPress: (notification: AppNotification) => void;
  onDeletePress: (notification: AppNotification) => void;
}

export const NotificationCard = memo(
  ({
    notification,
    disabled = false,
    hasTVPreferredFocus = false,
    onFocus,
    onPress,
    onDeletePress,
  }: NotificationCardProps) => {
    const [isCardFocused, setIsCardFocused] = useState(false);
    const [isDeleteFocused, setIsDeleteFocused] = useState(false);

    useTVEventHandler((evt) => {
      if (disabled || !evt || !isKeyDown(evt.eventKeyAction)) {
        return;
      }
      if (!isSelectEvent(evt.eventType?.toLowerCase())) {
        return;
      }
      if (isCardFocused) {
        onPress(notification);
      } else if (isDeleteFocused) {
        onDeletePress(notification);
      }
    });

    const isUnread = notification.status === 'UNREAD';
    const categoryLabel = getNotificationCategoryLabel(notification.type);
    const iconGlyph = getNotificationIconGlyph(notification.type);
    const timestampLabel = formatNotificationRelativeTime(
      notification.createdAt,
    );

    return (
      <View style={styles.cardRow}>
        <TouchableOpacity
          testID={`notification-card-${notification.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${categoryLabel}. ${notification.title}. ${notification.message}`}
          disabled={disabled}
          focusable={!disabled}
          activeOpacity={1}
          hasTVPreferredFocus={hasTVPreferredFocus}
          onFocus={() => {
            setIsCardFocused(true);
            onFocus?.();
          }}
          onBlur={() => setIsCardFocused(false)}
          onPress={() => {
            if (!disabled) {
              onPress(notification);
            }
          }}
          style={[
            styles.cardPressable,
            isUnread && styles.cardUnread,
            isCardFocused && styles.cardFocused,
            disabled && styles.cardDisabled,
          ]}>
          <View
            style={isUnread ? styles.unreadAccentBar : styles.readAccentBar}
          />
          <View style={styles.iconCircle}>
            <Text style={styles.iconGlyph}>{iconGlyph}</Text>
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardMetaRow}>
              <Text style={styles.categoryBadgeText}>{categoryLabel}</Text>
              {isUnread && (
                <View
                  testID={`notification-unread-dot-${notification.id}`}
                  style={styles.unreadDot}
                />
              )}
              <Text style={styles.timestampText}>{timestampLabel}</Text>
            </View>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {notification.title}
            </Text>
            <Text style={styles.cardMessage} numberOfLines={2}>
              {notification.message}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          testID={`notification-delete-${notification.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${notification.title}`}
          disabled={disabled}
          focusable={!disabled}
          activeOpacity={1}
          onFocus={() => setIsDeleteFocused(true)}
          onBlur={() => setIsDeleteFocused(false)}
          onPress={() => {
            if (!disabled) {
              onDeletePress(notification);
            }
          }}
          style={[
            styles.deleteButton,
            isDeleteFocused && styles.deleteButtonFocused,
            disabled && styles.actionButtonDisabled,
          ]}>
          <Text style={styles.deleteButtonText}>Delete</Text>
        </TouchableOpacity>
      </View>
    );
  },
);
