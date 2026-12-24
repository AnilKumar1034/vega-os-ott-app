/**
 * In-App Notification Center Domain Types (Day 1 Foundation)
 * LogiXstream Amazon Vega OS React Native Application
 */

import type {Timestamp} from 'firebase/firestore';
import type {RouteName} from '../../../constants/routes';

export type NotificationType =
  | 'NEW_RELEASE'
  | 'NEW_EPISODE'
  | 'NEW_SEASON'
  | 'WATCH_PARTY_INVITATION'
  | 'WATCH_PARTY_ACTIVITY'
  | 'CONTINUE_WATCHING'
  | 'SUBSCRIPTION'
  | 'ACCOUNT';

export type NotificationStatus = 'UNREAD' | 'READ';

export type NotificationScope = 'PROFILE' | 'USER';

export type NotificationContentType = 'MOVIE' | 'SERIES' | 'EPISODE';

export type NotificationActionType =
  | 'OPEN_MOVIE'
  | 'OPEN_SERIES'
  | 'OPEN_EPISODE'
  | 'OPEN_CONTENT'
  | 'RESUME_PLAYBACK'
  | 'OPEN_WATCH_PARTY'
  | 'JOIN_WATCH_PARTY'
  | 'OPEN_WATCH_PARTY_LOBBY'
  | 'OPEN_SUBSCRIPTION'
  | 'OPEN_ACCOUNT'
  | 'NONE';

export type FirestoreTimestampLike =
  | Timestamp
  | string
  | {seconds: number; nanoseconds: number};

export type NotificationMetadataValue = string | number | boolean | null;

export type NotificationMetadata = Record<string, NotificationMetadataValue>;

export interface NotificationActionTarget {
  type: NotificationActionType;
  routeName?: RouteName;
  contentId?: string;
  contentType?: NotificationContentType;
  watchPartyId?: string;
  roomCode?: string;
  seriesId?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  resumePositionSeconds?: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  profileId?: string;
  scope: NotificationScope;
  type: NotificationType;
  status: NotificationStatus;
  title: string;
  message: string;
  contentId?: string;
  contentType?: NotificationContentType;
  watchPartyId?: string;
  actionType: NotificationActionType;
  actionTarget?: NotificationActionTarget;
  dedupeKey?: string;
  createdAt: string;
  readAt?: string;
  expiresAt?: string;
  metadata?: NotificationMetadata;
}

export interface FirestoreNotificationDocument {
  id: string;
  userId: string;
  profileId?: string;
  scope: NotificationScope;
  type: NotificationType;
  status: NotificationStatus;
  title: string;
  message: string;
  contentId?: string;
  contentType?: NotificationContentType;
  watchPartyId?: string;
  actionType: NotificationActionType;
  actionTarget?: NotificationActionTarget;
  dedupeKey?: string;
  createdAt: FirestoreTimestampLike;
  readAt?: FirestoreTimestampLike | null;
  expiresAt?: FirestoreTimestampLike | null;
  metadata?: NotificationMetadata;
}

export interface NotificationQueryOptions {
  limit?: number;
  status?: NotificationStatus;
  type?: NotificationType;
  cursor?: string;
  includeExpired?: boolean;
}

export interface NotificationPageResult {
  items: AppNotification[];
  nextCursor?: string;
  hasMore: boolean;
}

export type NotificationErrorCode =
  | 'UNAUTHENTICATED'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'INVALID_ARGUMENT'
  | 'INVALID_PAYLOAD'
  | 'OWNERSHIP_MISMATCH'
  | 'NETWORK_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'BATCH_UPDATE_FAILED'
  | 'STALE_CONTEXT'
  | 'UNAUTHORIZED_CLIENT_CREATION'
  | 'DUPLICATE_NOTIFICATION'
  | 'UNKNOWN_ERROR';

export interface NotificationRepository {
  getNotifications(
    userId: string,
    profileId: string,
    options?: NotificationQueryOptions,
  ): Promise<AppNotification[]>;

  getNotificationsPage?(
    userId: string,
    profileId: string,
    options?: NotificationQueryOptions,
  ): Promise<NotificationPageResult>;

  getUnreadCount(userId: string, profileId: string): Promise<number>;

  markAsRead(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void>;

  markAllAsRead(userId: string, profileId: string): Promise<void>;

  deleteNotification(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void>;
}

export interface TrustedNotificationCreateRequest {
  userId: string;
  profileId?: string;
  scope: NotificationScope;
  type: NotificationType;
  title: string;
  message: string;
  contentId?: string;
  contentType?: NotificationContentType;
  watchPartyId?: string;
  actionType: NotificationActionType;
  actionTarget?: NotificationActionTarget;
  eventId: string;
  expiresAt?: string;
  metadata?: NotificationMetadata;
}

export interface NotificationServiceContext {
  userId: string;
  profileId: string;
  isKidsProfile?: boolean;
}

export type NotificationEventGenerator = 'backend' | 'client' | 'none_yet';

export interface NotificationEventMappingEntry {
  event: string;
  potentialNotification: string;
  notificationType: NotificationType;
  currentlyExists: boolean;
  sourceOfTruth: string;
  generator: NotificationEventGenerator;
  suitableForNotification: boolean;
  recipientScope: NotificationScope;
  deduplicationKeyPattern: string;
  notes: string;
}
