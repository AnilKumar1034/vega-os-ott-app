/**
 * Notification Service Abstraction (Day 2)
 * Coordinates validation, profile/kids isolation, error normalization,
 * profile-switching/logout lifecycle guards, and repository access,
 * reusing existing analyticsService without creating a duplicate analytics pipeline.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService} from '../../../analytics';
import {
  AppNotification,
  NotificationPageResult,
  NotificationQueryOptions,
  NotificationRepository,
  NotificationServiceContext,
  TrustedNotificationCreateRequest,
} from '../types/notification.types';
import {
  NotificationError,
  normalizeNotificationError,
} from '../utils/notificationErrors';
import {isNotificationExpired} from '../utils/notificationMapper';
import {
  assertValidNotificationId,
  isNotificationAllowedForProfile,
  validateNotificationOwnership,
} from '../utils/notificationValidator';
import {notificationRepository as defaultRepository} from './notificationRepository';

export class NotificationService {
  private readonly repository: NotificationRepository;
  private activeContext: NotificationServiceContext | null = null;
  private requestGeneration = 0;
  private cachedNotifications: AppNotification[] = [];
  private cachedUnreadCount = 0;

  constructor(repository: NotificationRepository = defaultRepository) {
    this.repository = repository;
  }

  /**
   * Updates active user/profile context (e.g., on profile switch).
   * Clears previous profile's in-memory cache and invalidates in-flight requests.
   */
  setActiveContext(context: NotificationServiceContext | null): void {
    if (
      context &&
      this.activeContext &&
      this.activeContext.userId === context.userId &&
      this.activeContext.profileId === context.profileId &&
      Boolean(this.activeContext.isKidsProfile) ===
        Boolean(context.isKidsProfile)
    ) {
      return;
    }
    this.requestGeneration += 1;
    this.cachedNotifications = [];
    this.cachedUnreadCount = 0;
    this.activeContext = context ? {...context} : null;
  }

  /**
   * Clears all in-memory notification state and invalidates pending requests (e.g., on logout).
   */
  clearContext(): void {
    this.requestGeneration += 1;
    this.activeContext = null;
    this.cachedNotifications = [];
    this.cachedUnreadCount = 0;
  }

  getActiveContext(): NotificationServiceContext | null {
    return this.activeContext ? {...this.activeContext} : null;
  }

  getCachedNotifications(): AppNotification[] {
    return [...this.cachedNotifications];
  }

  getCachedUnreadCount(): number {
    return this.cachedUnreadCount;
  }

  private assertContextMatchesGeneration(
    context: NotificationServiceContext,
    startGeneration: number,
  ): void {
    if (this.requestGeneration !== startGeneration) {
      throw new NotificationError(
        'STALE_CONTEXT',
        'Notification context changed while request was in flight',
        {retryable: false},
      );
    }
    if (
      this.activeContext &&
      (this.activeContext.userId !== context.userId ||
        this.activeContext.profileId !== context.profileId)
    ) {
      throw new NotificationError(
        'STALE_CONTEXT',
        'Active user/profile context does not match request context',
        {retryable: false},
      );
    }
  }

  private validateContext(context: NotificationServiceContext): void {
    try {
      assertValidNotificationId(context.userId, 'userId');
      assertValidNotificationId(context.profileId, 'profileId');
    } catch (err) {
      throw normalizeNotificationError(err);
    }
  }

  /**
   * Filters a list of notifications to enforce strict user/profile isolation,
   * expiration filtering, and Kids profile content restrictions.
   */
  filterForContext(
    notifications: AppNotification[],
    context: NotificationServiceContext,
    options?: {includeExpired?: boolean},
  ): AppNotification[] {
    this.validateContext(context);

    const includeExpired = options?.includeExpired ?? false;
    const isKids = Boolean(context.isKidsProfile);

    return notifications.filter((item) => {
      if (
        !validateNotificationOwnership(
          item,
          context.userId,
          context.profileId,
        )
      ) {
        return false;
      }
      if (!includeExpired && isNotificationExpired(item.expiresAt)) {
        return false;
      }
      if (!isNotificationAllowedForProfile(item, isKids)) {
        return false;
      }
      return true;
    });
  }

  async getNotificationsPage(
    context: NotificationServiceContext,
    options?: NotificationQueryOptions,
  ): Promise<NotificationPageResult> {
    this.validateContext(context);
    const generation = this.requestGeneration;

    try {
      const page = this.repository.getNotificationsPage
        ? await this.repository.getNotificationsPage(
            context.userId,
            context.profileId,
            options,
          )
        : {
            items: await this.repository.getNotifications(
              context.userId,
              context.profileId,
              options,
            ),
            hasMore: false,
            nextCursor: undefined,
          };

      this.assertContextMatchesGeneration(context, generation);

      const filtered = this.filterForContext(page.items, context, {
        includeExpired: options?.includeExpired,
      });

      if (!options?.cursor) {
        this.cachedNotifications = filtered;
      }

      return {
        items: filtered,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      };
    } catch (err) {
      throw normalizeNotificationError(err);
    }
  }

  async getNotifications(
    context: NotificationServiceContext,
    options?: NotificationQueryOptions,
  ): Promise<AppNotification[]> {
    const page = await this.getNotificationsPage(context, options);
    return page.items;
  }

  async getUnreadCount(context: NotificationServiceContext): Promise<number> {
    this.validateContext(context);
    const generation = this.requestGeneration;

    try {
      const count = await this.repository.getUnreadCount(
        context.userId,
        context.profileId,
      );
      this.assertContextMatchesGeneration(context, generation);
      this.cachedUnreadCount = count;
      return count;
    } catch (err) {
      throw normalizeNotificationError(err);
    }
  }

  async markAsRead(
    context: NotificationServiceContext,
    notificationId: string,
  ): Promise<void> {
    this.validateContext(context);
    try {
      assertValidNotificationId(notificationId, 'notificationId');
      const generation = this.requestGeneration;

      await this.repository.markAsRead(
        context.userId,
        context.profileId,
        notificationId,
      );

      this.assertContextMatchesGeneration(context, generation);

      let decremented = false;
      this.cachedNotifications = this.cachedNotifications.map((item) => {
        if (item.id === notificationId && item.status === 'UNREAD') {
          decremented = true;
          return {
            ...item,
            status: 'READ',
            readAt: new Date().toISOString(),
          };
        }
        return item;
      });
      if (decremented && this.cachedUnreadCount > 0) {
        this.cachedUnreadCount -= 1;
      }
    } catch (err) {
      throw normalizeNotificationError(err);
    }
  }

  async markAllAsRead(context: NotificationServiceContext): Promise<void> {
    this.validateContext(context);
    const generation = this.requestGeneration;

    try {
      await this.repository.markAllAsRead(context.userId, context.profileId);
      this.assertContextMatchesGeneration(context, generation);

      const nowIso = new Date().toISOString();
      this.cachedNotifications = this.cachedNotifications.map((item) =>
        item.status === 'UNREAD'
          ? {...item, status: 'READ', readAt: nowIso}
          : item,
      );
      this.cachedUnreadCount = 0;
    } catch (err) {
      throw normalizeNotificationError(err);
    }
  }

  async deleteNotification(
    context: NotificationServiceContext,
    notificationId: string,
  ): Promise<void> {
    this.validateContext(context);
    try {
      assertValidNotificationId(notificationId, 'notificationId');
      const generation = this.requestGeneration;

      await this.repository.deleteNotification(
        context.userId,
        context.profileId,
        notificationId,
      );

      this.assertContextMatchesGeneration(context, generation);

      const target = this.cachedNotifications.find(
        (item) => item.id === notificationId,
      );
      this.cachedNotifications = this.cachedNotifications.filter(
        (item) => item.id !== notificationId,
      );
      if (target?.status === 'UNREAD' && this.cachedUnreadCount > 0) {
        this.cachedUnreadCount -= 1;
      }
    } catch (err) {
      throw normalizeNotificationError(err);
    }
  }

  /**
   * Authoritative notification creation is prohibited on the client.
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

  /**
   * Exposes the shared analytics singleton reference for future phases.
   */
  getAnalyticsService() {
    return analyticsService;
  }
}

export const notificationService = new NotificationService();
