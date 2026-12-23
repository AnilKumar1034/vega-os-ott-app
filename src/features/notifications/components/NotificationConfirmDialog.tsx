/**
 * NotificationConfirmDialog Component (Day 3)
 * TV-friendly confirmation dialog for Mark All as Read and Delete Notification.
 * Uses TouchableOpacity + focusable + useTVEventHandler for Vega OS remote support.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useState} from 'react';
import {Modal, Text, TouchableOpacity, View} from 'react-native';
import {
  TVFocusGuideView,
  useTVEventHandler,
} from '@amazon-devices/react-native-kepler';
import {
  isBackEvent,
  isKeyDown,
  isSelectEvent,
} from '../../../utils/inputUtils';
import {styles} from '../styles/notificationCenter.styles';

export interface NotificationConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const NotificationConfirmDialog = ({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: NotificationConfirmDialogProps) => {
  const [focusedButton, setFocusedButton] = useState<'cancel' | 'confirm'>(
    'confirm',
  );

  useTVEventHandler((evt) => {
    if (!visible || !evt || !isKeyDown(evt.eventKeyAction)) {
      return;
    }
    const type = evt.eventType?.toLowerCase();
    if (isBackEvent(type)) {
      onCancel();
      return;
    }
    if (isSelectEvent(type)) {
      if (focusedButton === 'cancel') {
        onCancel();
      } else {
        onConfirm();
      }
    }
  });

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onCancel}>
      <View
        style={styles.modalBackdrop}
        testID="notification-confirm-dialog">
        <TVFocusGuideView autoFocus style={styles.modalCard}>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMessage}>{message}</Text>
          <View style={styles.modalActionsRow}>
            <TouchableOpacity
              testID="notification-dialog-cancel"
              focusable={true}
              activeOpacity={1}
              onFocus={() => setFocusedButton('cancel')}
              onPress={onCancel}
              style={[
                styles.actionButton,
                focusedButton === 'cancel' && styles.actionButtonFocused,
              ]}>
              <Text style={styles.actionButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="notification-dialog-confirm"
              focusable={true}
              activeOpacity={1}
              hasTVPreferredFocus
              onFocus={() => setFocusedButton('confirm')}
              onPress={onConfirm}
              style={[
                styles.actionButton,
                styles.actionButtonActive,
                focusedButton === 'confirm' && styles.actionButtonFocused,
              ]}>
              <Text style={styles.actionButtonText}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </TVFocusGuideView>
      </View>
    </Modal>
  );
};
