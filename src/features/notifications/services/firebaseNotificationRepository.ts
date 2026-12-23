/**
 * Firebase Firestore Notification Repository (Day 2)
 * Implements profile-scoped notification persistence using Firestore REST API v1
 * via authenticatedFirestoreFetch (matching profileRepository & watchProgressService)
 * and reuses existing Firebase App initialization without duplicating apps.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {firebaseConfig} from '../../../config/firebaseConfig';
import {authenticatedFirestoreFetch} from '../../../services/authService';
import {
  NOTIFICATION_FIRESTORE_PATHS,
  NOTIFICATION_QUERY_DEFAULTS,
} from '../constants/notification.constants';
import {
  AppNotification,
  NotificationPageResult,
  NotificationQueryOptions,
  NotificationRepository,
  TrustedNotificationCreateRequest,
} from '../types/notification.types';
import {
  mapFirestoreRestError,
  normalizeNotificationError,
  NotificationError,
} from '../utils/notificationErrors';
import {decodeFirestoreRestNotification} from '../utils/notificationMapper';
import {
  assertValidNotificationId,
  validateNotificationOwnership,
} from '../utils/notificationValidator';

const BATCH_CHUNK_SIZE = 50;
const MAX_TRANSIENT_RETRIES = 1;

const shouldUseEmulator = (): boolean =>
  typeof __DEV__ !== 'undefined' &&
  __DEV__ &&
  typeof process !== 'undefined' &&
  process.env?.USE_FIREBASE_EMULATOR === 'true';

const getFirestoreRootUrl = (): string =>
  shouldUseEmulator()
    ? `http://127.0.0.1:8080/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`
    : `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

const readJsonSafe = async (response: Response): Promise<Record<string, any>> => {
  try {
    return (await response.json()) as Record<string, any>;
  } catch {
    return {};
  }
};

const devLog = (message: string, details?: Record<string, unknown>): void => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    if (details) {
      console.log(`[NotificationRepo] ${message}`, details);
    } else {
      console.log(`[NotificationRepo] ${message}`);
    }
  }
};

/**
 * Reuses the existing Firebase app instance if already initialized
 * (e.g., by analyticsService or watchPartyFirestoreClient).
 */
export const getNotificationFirebaseApp = (): FirebaseApp => {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
};

export class FirebaseNotificationRepository implements NotificationRepository {
  private async executeWithRetry<T>(operation: () => Promise<T>): Promise<T> {
    let attempt = 0;
    while (true) {
      try {
        return await operation();
      } catch (err) {
        const normalized = normalizeNotificationError(err);
        if (!normalized.retryable || attempt >= MAX_TRANSIENT_RETRIES) {
          throw normalized;
        }
        attempt += 1;
        devLog('Retrying transient notification repository error', {
          code: normalized.code,
          attempt,
        });
      }
    }
  }

  private async fetchOrThrow(
    url: string,
    init?: {method?: string; headers?: Record<string, string>; body?: string},
  ): Promise<Response> {
    const response = await authenticatedFirestoreFetch(url, init);
    if (!response.ok) {
      const json = await readJsonSafe(response);
      const errMessage =
        (json?.error?.message as string | undefined) ||
        (Array.isArray(json) && json[0]?.error?.message) ||
        `Firestore request failed (${response.status})`;
      throw mapFirestoreRestError(response.status, errMessage);
    }
    return response;
  }

  private buildStructuredQuery(options?: NotificationQueryOptions) {
    const requestedLimit =
      options?.limit ?? NOTIFICATION_QUERY_DEFAULTS.DEFAULT_PAGE_SIZE;
    const boundedLimit = Math.max(
      1,
      Math.min(requestedLimit, NOTIFICATION_QUERY_DEFAULTS.MAX_PAGE_SIZE),
    );

    const filters: Record<string, unknown>[] = [];
    if (options?.status) {
      filters.push({
        fieldFilter: {
          field: {fieldPath: 'status'},
          op: 'EQUAL',
          value: {stringValue: options.status},
        },
      });
    }
    if (options?.type) {
      filters.push({
        fieldFilter: {
          field: {fieldPath: 'type'},
          op: 'EQUAL',
          value: {stringValue: options.type},
        },
      });
    }

    const structuredQuery: Record<string, unknown> = {
      from: [{collectionId: 'notifications'}],
      orderBy: [{field: {fieldPath: 'createdAt'}, direction: 'DESCENDING'}],
      limit: boundedLimit + 1,
    };

    if (filters.length === 1) {
      structuredQuery.where = filters[0];
    } else if (filters.length > 1) {
      structuredQuery.where = {
        compositeFilter: {
          op: 'AND',
          filters,
        },
      };
    }

    if (options?.cursor) {
      structuredQuery.startAt = {
        values: [{stringValue: options.cursor}],
        before: false,
      };
    }

    return {structuredQuery, boundedLimit};
  }

  async getNotificationsPage(
    userId: string,
    profileId: string,
    options?: NotificationQueryOptions,
  ): Promise<NotificationPageResult> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');

    return this.executeWithRetry(async () => {
      const root = getFirestoreRootUrl();
      const parentUrl = `${root}/users/${userId}/profiles/${profileId}:runQuery`;
      const {structuredQuery, boundedLimit} = this.buildStructuredQuery(options);

      const response = await this.fetchOrThrow(parentUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({structuredQuery}),
      });

      const rows = (await response.json().catch(() => [])) as Array<{
        document?: {
          name?: string;
          fields?: Record<string, Record<string, unknown>>;
        };
      }>;

      const decoded = (Array.isArray(rows) ? rows : [])
        .map((row) =>
          row?.document ? decodeFirestoreRestNotification(row.document) : null,
        )
        .filter(
          (item): item is AppNotification =>
            item !== null &&
            validateNotificationOwnership(item, userId, profileId),
        );

      const hasMore = decoded.length > boundedLimit;
      const items = hasMore ? decoded.slice(0, boundedLimit) : decoded;
      const nextCursor =
        hasMore && items.length > 0
          ? items[items.length - 1].createdAt
          : undefined;

      return {items, nextCursor, hasMore};
    });
  }

  async getNotifications(
    userId: string,
    profileId: string,
    options?: NotificationQueryOptions,
  ): Promise<AppNotification[]> {
    const page = await this.getNotificationsPage(userId, profileId, options);
    return page.items;
  }

  async getUnreadCount(userId: string, profileId: string): Promise<number> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');

    return this.executeWithRetry(async () => {
      const root = getFirestoreRootUrl();
      const aggUrl = `${root}/users/${userId}/profiles/${profileId}:runAggregationQuery`;

      const aggBody = {
        structuredAggregationQuery: {
          structuredQuery: {
            from: [{collectionId: 'notifications'}],
            where: {
              fieldFilter: {
                field: {fieldPath: 'status'},
                op: 'EQUAL',
                value: {stringValue: 'UNREAD'},
              },
            },
          },
          aggregations: [{alias: 'unreadCount', count: {}}],
        },
      };

      const response = await authenticatedFirestoreFetch(aggUrl, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(aggBody),
      });

      if (response.ok) {
        const rows = (await response.json().catch(() => [])) as Array<{
          result?: {
            aggregateFields?: {
              unreadCount?: {integerValue?: string; doubleValue?: number};
            };
          };
        }>;
        const field = rows?.[0]?.result?.aggregateFields?.unreadCount;
        if (field?.integerValue !== undefined) {
          return Number(field.integerValue);
        }
        if (field?.doubleValue !== undefined) {
          return Math.floor(Number(field.doubleValue));
        }
        return 0;
      }

      // Fallback only if aggregation endpoint is unsupported (404/501)
      if (response.status === 404 || response.status === 501) {
        devLog('Aggregation query unsupported; using bounded unread fallback');
        const fallbackPage = await this.getNotificationsPage(
          userId,
          profileId,
          {
            status: 'UNREAD',
            limit: NOTIFICATION_QUERY_DEFAULTS.MAX_PAGE_SIZE,
          },
        );
        return fallbackPage.items.length;
      }

      const json = await readJsonSafe(response);
      throw mapFirestoreRestError(
        response.status,
        json?.error?.message || `Unread count failed (${response.status})`,
      );
    });
  }

  async markAsRead(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');
    assertValidNotificationId(notificationId, 'notificationId');

    return this.executeWithRetry(async () => {
      const root = getFirestoreRootUrl();
      const docPath = NOTIFICATION_FIRESTORE_PATHS.profileNotification(
        userId,
        profileId,
        notificationId,
      );
      const docUrl = `${root}/${docPath}`;

      const getRes = await this.fetchOrThrow(docUrl, {method: 'GET'});
      const docJson = (await readJsonSafe(getRes)) as {
        name?: string;
        fields?: Record<string, Record<string, unknown>>;
      };
      const existing = decodeFirestoreRestNotification(docJson);
      if (!existing) {
        throw new NotificationError(
          'INVALID_PAYLOAD',
          'Notification document is malformed',
          {retryable: false},
        );
      }
      if (!validateNotificationOwnership(existing, userId, profileId)) {
        throw new NotificationError(
          'OWNERSHIP_MISMATCH',
          'Notification does not belong to active user/profile',
          {retryable: false},
        );
      }
      if (existing.status === 'READ') {
        return;
      }

      const nowIso = new Date().toISOString();
      const patchUrl = `${docUrl}?updateMask.fieldPaths=status&updateMask.fieldPaths=readAt`;
      await this.fetchOrThrow(patchUrl, {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fields: {
            status: {stringValue: 'READ'},
            readAt: {stringValue: nowIso},
          },
        }),
      });
    });
  }

  async markAllAsRead(userId: string, profileId: string): Promise<void> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');

    const root = getFirestoreRootUrl();
    const commitUrl = `${root}:commit`;
    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    let cursor: string | undefined;

    while (true) {
      const page = await this.getNotificationsPage(userId, profileId, {
        status: 'UNREAD',
        limit: BATCH_CHUNK_SIZE,
        cursor,
      });

      if (page.items.length === 0) {
        break;
      }

      const writes = page.items.map((item) => ({
        update: {
          name: `projects/${firebaseConfig.projectId}/databases/(default)/documents/${NOTIFICATION_FIRESTORE_PATHS.profileNotification(
            userId,
            profileId,
            item.id,
          )}`,
          fields: {
            status: {stringValue: 'READ'},
            readAt: {stringValue: nowIso},
          },
        },
        updateMask: {
          fieldPaths: ['status', 'readAt'],
        },
      }));

      try {
        await this.executeWithRetry(async () => {
          await this.fetchOrThrow(commitUrl, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({writes}),
          });
        });
        updatedCount += writes.length;
      } catch (err) {
        const normalized = normalizeNotificationError(err);
        if (updatedCount > 0) {
          throw new NotificationError(
            'BATCH_UPDATE_FAILED',
            `Batch markAllAsRead partially failed after updating ${updatedCount} notifications: ${normalized.message}`,
            {retryable: false, statusCode: normalized.statusCode},
          );
        }
        throw normalized;
      }

      if (!page.hasMore || !page.nextCursor) {
        break;
      }
      cursor = page.nextCursor;
    }
  }

  async deleteNotification(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');
    assertValidNotificationId(notificationId, 'notificationId');

    return this.executeWithRetry(async () => {
      const root = getFirestoreRootUrl();
      const docUrl = `${root}/${NOTIFICATION_FIRESTORE_PATHS.profileNotification(
        userId,
        profileId,
        notificationId,
      )}`;

      const getRes = await authenticatedFirestoreFetch(docUrl, {method: 'GET'});
      if (getRes.status === 404) {
        // Already deleted — treat safely
        return;
      }
      if (!getRes.ok) {
        const json = await readJsonSafe(getRes);
        throw mapFirestoreRestError(getRes.status, json?.error?.message);
      }

      const docJson = (await readJsonSafe(getRes)) as {
        name?: string;
        fields?: Record<string, Record<string, unknown>>;
      };
      const existing = decodeFirestoreRestNotification(docJson);
      if (existing && !validateNotificationOwnership(existing, userId, profileId)) {
        throw new NotificationError(
          'OWNERSHIP_MISMATCH',
          'Cannot delete notification belonging to another user/profile',
          {retryable: false},
        );
      }

      await this.fetchOrThrow(docUrl, {method: 'DELETE'});
    });
  }

  /**
   * Authoritative notification creation is blocked on the client.
   * Notifications must be created by trusted Cloud Functions / Firebase Admin SDK.
   */
  async createTrustedNotification(
    _request: TrustedNotificationCreateRequest,
  ): Promise<never> {
    throw new NotificationError(
      'UNAUTHORIZED_CLIENT_CREATION',
      'Client-side authoritative notification creation is prohibited. Use a trusted backend Cloud Function.',
      {retryable: false},
    );
  }
}
