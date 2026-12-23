/**
 * In-App Notification Center Mapper & Serializer (Day 1 Foundation)
 * Handles Firestore timestamp normalization, safe payload deserialization,
 * and deterministic notification ID generation.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  AppNotification,
  FirestoreNotificationDocument,
  FirestoreTimestampLike,
  NotificationActionTarget,
  NotificationActionType,
  NotificationMetadata,
  NotificationMetadataValue,
  NotificationScope,
  NotificationType,
} from '../types/notification.types';
import {
  hasSensitiveMetadataKeys,
  isValidNotificationActionType,
  isValidNotificationContentType,
  isValidNotificationScope,
  isValidNotificationStatus,
  isValidNotificationType,
} from './notificationValidator';

export const toNotificationIsoString = (
  value?: FirestoreTimestampLike | null,
): string | undefined => {
  if (!value) {
    return undefined;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? undefined : new Date(parsed).toISOString();
  }
  if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof value.toDate === 'function'
  ) {
    const date = value.toDate();
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  if (
    typeof value === 'object' &&
    'seconds' in value &&
    typeof value.seconds === 'number'
  ) {
    const ms =
      value.seconds * 1000 + Math.floor((value.nanoseconds ?? 0) / 1_000_000);
    return new Date(ms).toISOString();
  }
  return undefined;
};

export const isNotificationExpired = (
  expiresAt?: string,
  nowMs: number = Date.now(),
): boolean => {
  if (!expiresAt) {
    return false;
  }
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) {
    return false;
  }
  return expiryMs <= nowMs;
};

const sanitizeMetadata = (
  raw: unknown,
): NotificationMetadata | undefined => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const entries: Record<string, NotificationMetadataValue> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (
      typeof val === 'string' ||
      typeof val === 'number' ||
      typeof val === 'boolean' ||
      val === null
    ) {
      entries[key] = val;
    }
  }
  const sensitive = hasSensitiveMetadataKeys(entries);
  for (const key of sensitive) {
    delete entries[key];
  }
  return Object.keys(entries).length > 0 ? entries : undefined;
};

const mapActionTarget = (
  raw: unknown,
  fallbackType: NotificationActionType,
): NotificationActionTarget | undefined => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const type = isValidNotificationActionType(obj.type)
    ? obj.type
    : fallbackType;

  return {
    type,
    ...(typeof obj.routeName === 'string' ? {routeName: obj.routeName as NotificationActionTarget['routeName']} : {}),
    ...(typeof obj.contentId === 'string' ? {contentId: obj.contentId} : {}),
    ...(isValidNotificationContentType(obj.contentType)
      ? {contentType: obj.contentType}
      : {}),
    ...(typeof obj.watchPartyId === 'string'
      ? {watchPartyId: obj.watchPartyId}
      : {}),
    ...(typeof obj.roomCode === 'string' ? {roomCode: obj.roomCode} : {}),
    ...(typeof obj.seriesId === 'string' ? {seriesId: obj.seriesId} : {}),
    ...(typeof obj.seasonNumber === 'number'
      ? {seasonNumber: obj.seasonNumber}
      : {}),
    ...(typeof obj.episodeNumber === 'number'
      ? {episodeNumber: obj.episodeNumber}
      : {}),
    ...(typeof obj.resumePositionSeconds === 'number'
      ? {resumePositionSeconds: obj.resumePositionSeconds}
      : {}),
  };
};

/**
 * Safely maps a raw Firestore document payload to a typed AppNotification.
 * Returns null if required fields are missing or the notification type is unsupported.
 */
export const mapFirestoreDocToNotification = (
  docId: string,
  raw: Record<string, unknown>,
): AppNotification | null => {
  const id = (typeof raw.id === 'string' && raw.id.trim()) || docId;
  const userId = typeof raw.userId === 'string' ? raw.userId.trim() : '';
  const profileId =
    typeof raw.profileId === 'string' && raw.profileId.trim()
      ? raw.profileId.trim()
      : undefined;

  if (!id || !userId) {
    return null;
  }

  if (!isValidNotificationType(raw.type)) {
    return null;
  }

  const scope: NotificationScope = isValidNotificationScope(raw.scope)
    ? raw.scope
    : profileId
    ? 'PROFILE'
    : 'USER';

  if (scope === 'PROFILE' && !profileId) {
    return null;
  }

  const status = isValidNotificationStatus(raw.status) ? raw.status : 'UNREAD';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const message = typeof raw.message === 'string' ? raw.message.trim() : '';
  const createdAt = toNotificationIsoString(
    raw.createdAt as FirestoreTimestampLike | undefined,
  );

  if (!title || !message || !createdAt) {
    return null;
  }

  const actionType: NotificationActionType = isValidNotificationActionType(
    raw.actionType,
  )
    ? raw.actionType
    : 'NONE';

  const readAt = toNotificationIsoString(
    raw.readAt as FirestoreTimestampLike | undefined,
  );
  const expiresAt = toNotificationIsoString(
    raw.expiresAt as FirestoreTimestampLike | undefined,
  );

  const notification: AppNotification = {
    id,
    userId,
    ...(profileId ? {profileId} : {}),
    scope,
    type: raw.type,
    status,
    title,
    message,
    ...(typeof raw.contentId === 'string' && raw.contentId.trim()
      ? {contentId: raw.contentId.trim()}
      : {}),
    ...(isValidNotificationContentType(raw.contentType)
      ? {contentType: raw.contentType}
      : {}),
    ...(typeof raw.watchPartyId === 'string' && raw.watchPartyId.trim()
      ? {watchPartyId: raw.watchPartyId.trim()}
      : {}),
    actionType,
    ...(raw.actionTarget
      ? {actionTarget: mapActionTarget(raw.actionTarget, actionType)}
      : {}),
    ...(typeof raw.dedupeKey === 'string' && raw.dedupeKey.trim()
      ? {dedupeKey: raw.dedupeKey.trim()}
      : {}),
    createdAt,
    ...(readAt ? {readAt} : {}),
    ...(expiresAt ? {expiresAt} : {}),
    ...(raw.metadata ? {metadata: sanitizeMetadata(raw.metadata)} : {}),
  };

  return notification;
};

export const mapNotificationToFirestoreDoc = (
  notification: AppNotification,
): FirestoreNotificationDocument => ({
  id: notification.id,
  userId: notification.userId,
  ...(notification.profileId ? {profileId: notification.profileId} : {}),
  scope: notification.scope,
  type: notification.type,
  status: notification.status,
  title: notification.title,
  message: notification.message,
  ...(notification.contentId ? {contentId: notification.contentId} : {}),
  ...(notification.contentType ? {contentType: notification.contentType} : {}),
  ...(notification.watchPartyId
    ? {watchPartyId: notification.watchPartyId}
    : {}),
  actionType: notification.actionType,
  ...(notification.actionTarget
    ? {actionTarget: notification.actionTarget}
    : {}),
  ...(notification.dedupeKey ? {dedupeKey: notification.dedupeKey} : {}),
  createdAt: notification.createdAt,
  readAt: notification.readAt ?? null,
  expiresAt: notification.expiresAt ?? null,
  ...(notification.metadata ? {metadata: notification.metadata} : {}),
});

/**
 * Generates a deterministic Firestore-safe notification ID to prevent
 * duplicate notifications for the same underlying event.
 */
export const buildStableNotificationId = (params: {
  type: NotificationType;
  userId: string;
  profileId?: string;
  entityId: string;
  dedupeKey?: string;
}): string => {
  const sanitizeSegment = (segment: string): string =>
    segment
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');

  const segments = [
    sanitizeSegment(params.type),
    sanitizeSegment(params.userId),
    ...(params.profileId ? [sanitizeSegment(params.profileId)] : []),
    sanitizeSegment(params.entityId),
    ...(params.dedupeKey ? [sanitizeSegment(params.dedupeKey)] : []),
  ];

  return segments.join('__');
};

const decodeFirestoreRestValue = (val: Record<string, unknown>): unknown => {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr =
      (val.arrayValue as {values?: Record<string, unknown>[]}).values ?? [];
    return arr.map(decodeFirestoreRestValue);
  }
  if ('mapValue' in val) {
    const fields =
      (val.mapValue as {fields?: Record<string, Record<string, unknown>>})
        .fields ?? {};
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(fields)) {
      out[key] = decodeFirestoreRestValue(fields[key]);
    }
    return out;
  }
  return undefined;
};

/**
 * Decodes a Firestore REST API v1 document object into an AppNotification.
 * Returns null if the document is missing fields or invalid.
 */
export const decodeFirestoreRestNotification = (doc: {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
}): AppNotification | null => {
  if (!doc?.fields) {
    return null;
  }
  const nameParts = typeof doc.name === 'string' ? doc.name.split('/') : [];
  const docId = nameParts[nameParts.length - 1] || '';
  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(doc.fields)) {
    raw[key] = decodeFirestoreRestValue(doc.fields[key]);
  }
  return mapFirestoreDocToNotification(docId, raw);
};
