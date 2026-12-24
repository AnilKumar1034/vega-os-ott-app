/**
 * In-App Notification Center Constants & Firestore Paths (Day 1 Foundation)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  NotificationActionType,
  NotificationContentType,
  NotificationScope,
  NotificationStatus,
  NotificationType,
} from '../types/notification.types';

export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  'NEW_RELEASE',
  'NEW_EPISODE',
  'NEW_SEASON',
  'WATCH_PARTY_INVITATION',
  'WATCH_PARTY_ACTIVITY',
  'CONTINUE_WATCHING',
  'SUBSCRIPTION',
  'ACCOUNT',
] as const;

export const NOTIFICATION_STATUSES: readonly NotificationStatus[] = [
  'UNREAD',
  'READ',
] as const;

export const NOTIFICATION_SCOPES: readonly NotificationScope[] = [
  'PROFILE',
  'USER',
] as const;

export const NOTIFICATION_CONTENT_TYPES: readonly NotificationContentType[] = [
  'MOVIE',
  'SERIES',
  'EPISODE',
] as const;

export const NOTIFICATION_ACTION_TYPES: readonly NotificationActionType[] = [
  'OPEN_MOVIE',
  'OPEN_SERIES',
  'OPEN_EPISODE',
  'OPEN_CONTENT',
  'RESUME_PLAYBACK',
  'OPEN_WATCH_PARTY',
  'JOIN_WATCH_PARTY',
  'OPEN_WATCH_PARTY_LOBBY',
  'OPEN_SUBSCRIPTION',
  'OPEN_ACCOUNT',
  'NONE',
] as const;

export const KIDS_RESTRICTED_NOTIFICATION_TYPES: readonly NotificationType[] = [
  'SUBSCRIPTION',
  'ACCOUNT',
] as const;

export const NOTIFICATION_QUERY_DEFAULTS = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 50,
  MAX_TITLE_LENGTH: 120,
  MAX_MESSAGE_LENGTH: 500,
  MAX_METADATA_KEYS: 15,
} as const;

export const SENSITIVE_NOTIFICATION_METADATA_KEYS: readonly string[] = [
  'password',
  'token',
  'idtoken',
  'refreshtoken',
  'accesstoken',
  'secret',
  'drm',
  'widevine',
  'licensekey',
  'pin',
] as const;

/**
 * Firestore paths for notifications.
 * Primary collection: users/{userId}/profiles/{profileId}/notifications/{notificationId}
 * This aligns with existing profile-scoped subcollections (continueWatching, watchlist, history)
 * and existing Firestore Security Rules (match /users/{userId}/{document=**}).
 */
export const NOTIFICATION_FIRESTORE_PATHS = {
  profileNotifications: (userId: string, profileId: string): string =>
    `users/${userId}/profiles/${profileId}/notifications`,
  profileNotification: (
    userId: string,
    profileId: string,
    notificationId: string,
  ): string =>
    `users/${userId}/profiles/${profileId}/notifications/${notificationId}`,
  userNotifications: (userId: string): string =>
    `users/${userId}/notifications`,
  userNotification: (userId: string, notificationId: string): string =>
    `users/${userId}/notifications/${notificationId}`,
} as const;
