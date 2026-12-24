/**
 * In-App Notification Center Validation Utilities (Day 1 Foundation)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  KIDS_RESTRICTED_NOTIFICATION_TYPES,
  NOTIFICATION_ACTION_TYPES,
  NOTIFICATION_CONTENT_TYPES,
  NOTIFICATION_QUERY_DEFAULTS,
  NOTIFICATION_SCOPES,
  NOTIFICATION_STATUSES,
  NOTIFICATION_TYPES,
  SENSITIVE_NOTIFICATION_METADATA_KEYS,
} from '../constants/notification.constants';
import {
  AppNotification,
  NotificationActionTarget,
  NotificationActionType,
  NotificationContentType,
  NotificationMetadata,
  NotificationScope,
  NotificationStatus,
  NotificationType,
} from '../types/notification.types';

export const assertValidNotificationId = (
  value: string,
  label: string,
): void => {
  if (
    !value ||
    typeof value !== 'string' ||
    !value.trim() ||
    value.includes('/')
  ) {
    throw new Error(`Invalid notification ${label}: "${String(value)}"`);
  }
};

export const isValidNotificationType = (
  value: unknown,
): value is NotificationType =>
  typeof value === 'string' &&
  (NOTIFICATION_TYPES as readonly string[]).includes(value);

export const isValidNotificationStatus = (
  value: unknown,
): value is NotificationStatus =>
  typeof value === 'string' &&
  (NOTIFICATION_STATUSES as readonly string[]).includes(value);

export const isValidNotificationScope = (
  value: unknown,
): value is NotificationScope =>
  typeof value === 'string' &&
  (NOTIFICATION_SCOPES as readonly string[]).includes(value);

export const isValidNotificationContentType = (
  value: unknown,
): value is NotificationContentType =>
  typeof value === 'string' &&
  (NOTIFICATION_CONTENT_TYPES as readonly string[]).includes(value);

export const isValidNotificationActionType = (
  value: unknown,
): value is NotificationActionType =>
  typeof value === 'string' &&
  (NOTIFICATION_ACTION_TYPES as readonly string[]).includes(value);

export const validateNotificationOwnership = (
  notification: Pick<AppNotification, 'userId' | 'profileId' | 'scope'>,
  expectedUserId: string,
  expectedProfileId?: string,
): boolean => {
  if (!expectedUserId || !notification.userId) {
    return false;
  }
  if (notification.userId !== expectedUserId) {
    return false;
  }
  if (notification.scope === 'PROFILE') {
    if (!expectedProfileId || !notification.profileId) {
      return false;
    }
    return notification.profileId === expectedProfileId;
  }
  return true;
};

export const isNotificationAllowedForProfile = (
  notification: Pick<AppNotification, 'type'>,
  isKidsProfile: boolean,
): boolean => {
  if (!isKidsProfile) {
    return true;
  }
  return !(KIDS_RESTRICTED_NOTIFICATION_TYPES as readonly string[]).includes(
    notification.type,
  );
};

export const hasSensitiveMetadataKeys = (
  metadata?: NotificationMetadata,
): string[] => {
  if (!metadata) {
    return [];
  }
  return Object.keys(metadata).filter((key) => {
    const normalized = key.trim().toLowerCase();
    return SENSITIVE_NOTIFICATION_METADATA_KEYS.some((blocked) =>
      normalized.includes(blocked),
    );
  });
};

export const validateNotificationAction = (
  action?: NotificationActionTarget,
): {isValid: boolean; reason?: string} => {
  if (!action) {
    return {isValid: true};
  }
  if (!isValidNotificationActionType(action.type)) {
    return {isValid: false, reason: `Unsupported actionType: ${String(action.type)}`};
  }
  if (
    (action.type === 'OPEN_MOVIE' ||
      action.type === 'OPEN_SERIES' ||
      action.type === 'OPEN_EPISODE' ||
      action.type === 'OPEN_CONTENT' ||
      action.type === 'RESUME_PLAYBACK') &&
    !action.contentId?.trim()
  ) {
    return {
      isValid: false,
      reason: `${action.type} requires a non-empty contentId`,
    };
  }
  if (
    (action.type === 'OPEN_WATCH_PARTY' ||
      action.type === 'JOIN_WATCH_PARTY' ||
      action.type === 'OPEN_WATCH_PARTY_LOBBY') &&
    !action.watchPartyId?.trim() &&
    !action.roomCode?.trim()
  ) {
    return {
      isValid: false,
      reason: `${action.type} requires watchPartyId or roomCode`,
    };
  }
  if (
    action.contentType !== undefined &&
    !isValidNotificationContentType(action.contentType)
  ) {
    return {
      isValid: false,
      reason: `Unsupported contentType: ${String(action.contentType)}`,
    };
  }
  return {isValid: true};
};

export const validateNotificationPayload = (
  payload: Partial<AppNotification>,
): {isValid: boolean; errors: string[]} => {
  const errors: string[] = [];

  if (!payload.id || typeof payload.id !== 'string' || !payload.id.trim()) {
    errors.push('Missing or invalid notification id');
  } else if (payload.id.includes('/')) {
    errors.push('Notification id must not contain "/"');
  }

  if (
    !payload.userId ||
    typeof payload.userId !== 'string' ||
    !payload.userId.trim()
  ) {
    errors.push('Missing or invalid userId');
  }

  const scope: NotificationScope = payload.scope ?? 'PROFILE';
  if (!isValidNotificationScope(scope)) {
    errors.push(`Unsupported scope: ${String(payload.scope)}`);
  } else if (scope === 'PROFILE' && !payload.profileId?.trim()) {
    errors.push('Profile-scoped notification requires profileId');
  }

  if (!isValidNotificationType(payload.type)) {
    errors.push(`Unsupported notification type: ${String(payload.type)}`);
  }

  if (!isValidNotificationStatus(payload.status)) {
    errors.push(`Unsupported notification status: ${String(payload.status)}`);
  }

  if (!payload.title || typeof payload.title !== 'string' || !payload.title.trim()) {
    errors.push('Missing or empty title');
  } else if (
    payload.title.length > NOTIFICATION_QUERY_DEFAULTS.MAX_TITLE_LENGTH
  ) {
    errors.push('Title exceeds maximum allowed length');
  }

  if (
    !payload.message ||
    typeof payload.message !== 'string' ||
    !payload.message.trim()
  ) {
    errors.push('Missing or empty message');
  } else if (
    payload.message.length > NOTIFICATION_QUERY_DEFAULTS.MAX_MESSAGE_LENGTH
  ) {
    errors.push('Message exceeds maximum allowed length');
  }

  if (
    !payload.createdAt ||
    typeof payload.createdAt !== 'string' ||
    Number.isNaN(Date.parse(payload.createdAt))
  ) {
    errors.push('Missing or invalid createdAt timestamp');
  }

  if (payload.actionTarget) {
    const actionCheck = validateNotificationAction(payload.actionTarget);
    if (!actionCheck.isValid && actionCheck.reason) {
      errors.push(actionCheck.reason);
    }
  }

  if (payload.metadata) {
    const keys = Object.keys(payload.metadata);
    if (keys.length > NOTIFICATION_QUERY_DEFAULTS.MAX_METADATA_KEYS) {
      errors.push('Metadata exceeds maximum allowed key count');
    }
    const sensitiveKeys = hasSensitiveMetadataKeys(payload.metadata);
    if (sensitiveKeys.length > 0) {
      errors.push(
        `Sensitive metadata keys are not permitted: ${sensitiveKeys.join(', ')}`,
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};
