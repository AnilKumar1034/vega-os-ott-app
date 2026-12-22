/**
 * Notification Service Abstraction (Day 1 Foundation)
 * Coordinates validation, profile/kids isolation, and repository access,
 * reusing existing analyticsService without creating a duplicate analytics pipeline.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {analyticsService} from '../../../analytics';
import {
  AppNotification,
  NotificationQueryOptions,
  NotificationRepository,
  NotificationServiceContext,
} from '../types/notification.types';
import {
  assertValidNotificationId,
  isNotificationAllowedForProfile,
  validateNotificationOwnership,
} from '../utils/notificationValidator';
import {isNotificationExpired} from '../utils/notificationMapper';
import {notificationRepository as defaultRepository} from './notificationRepository';

export class NotificationService {
  private readonly repository: NotificationRepository;

  constructor(repository: NotificationRepository = defaultRepository) {
    this.repository = repository;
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
    assertValidNotificationId(context.userId, 'userId');
    assertValidNotificationId(context.profileId, 'profileId');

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

  async getNotifications(
    context: NotificationServiceContext,
    options?: NotificationQueryOptions,
  ): Promise<AppNotification[]> {
    assertValidNotificationId(context.userId, 'userId');
    assertValidNotificationId(context.profileId, 'profileId');

    const items = await this.repository.getNotifications(
      context.userId,
      context.profileId,
      options,
    );

    return this.filterForContext(items, context, {
      includeExpired: options?.includeExpired,
    });
  }

  async getUnreadCount(context: NotificationServiceContext): Promise<number> {
    assertValidNotificationId(context.userId, 'userId');
    assertValidNotificationId(context.profileId, 'profileId');

    return this.repository.getUnreadCount(context.userId, context.profileId);
  }

  async markAsRead(
    context: NotificationServiceContext,
    notificationId: string,
  ): Promise<void> {
    assertValidNotificationId(context.userId, 'userId');
    assertValidNotificationId(context.profileId, 'profileId');
    assertValidNotificationId(notificationId, 'notificationId');

    await this.repository.markAsRead(
      context.userId,
      context.profileId,
      notificationId,
    );
  }

  async markAllAsRead(context: NotificationServiceContext): Promise<void> {
    assertValidNotificationId(context.userId, 'userId');
    assertValidNotificationId(context.profileId, 'profileId');

    await this.repository.markAllAsRead(context.userId, context.profileId);
  }

  /**
   * Exposes the shared analytics singleton reference for future phases.
   */
  getAnalyticsService() {
    return analyticsService;
  }
}

export const notificationService = new NotificationService();
