/**
 * Development-Only Mock Notification Data & Repository (Day 1 Foundation)
 * Strictly isolated from production FirebaseNotificationRepository.
 * Never use in production builds.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  AppNotification,
  NotificationQueryOptions,
  NotificationRepository,
} from '../types/notification.types';

export const DEV_ONLY_MOCK_NOTIFICATIONS: readonly AppNotification[] = [
  {
    id: 'mock_new_release_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'NEW_RELEASE',
    status: 'UNREAD',
    title: 'New Movie Available',
    message: 'Angel One is now streaming in 4K.',
    contentId: 'angel-one',
    contentType: 'MOVIE',
    actionType: 'OPEN_CONTENT',
    actionTarget: {
      type: 'OPEN_CONTENT',
      contentId: 'angel-one',
      contentType: 'MOVIE',
    },
    createdAt: '2026-12-18T08:00:00.000Z',
  },
  {
    id: 'mock_continue_watching_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'CONTINUE_WATCHING',
    status: 'READ',
    title: 'Pick Up Where You Left Off',
    message: 'Continue watching from 14:20.',
    contentId: 'sample-movie-2',
    contentType: 'MOVIE',
    actionType: 'RESUME_PLAYBACK',
    actionTarget: {
      type: 'RESUME_PLAYBACK',
      contentId: 'sample-movie-2',
      contentType: 'MOVIE',
      resumePositionSeconds: 860,
    },
    createdAt: '2026-12-17T20:00:00.000Z',
    readAt: '2026-12-17T21:00:00.000Z',
  },
] as const;

/**
 * @devOnly Isolated in-memory repository for local development and unit tests.
 */
export class DevOnlyMockNotificationRepository
  implements NotificationRepository
{
  private items: AppNotification[];

  constructor(seed: readonly AppNotification[] = DEV_ONLY_MOCK_NOTIFICATIONS) {
    if (typeof __DEV__ !== 'undefined' && !__DEV__) {
      throw new Error(
        'DevOnlyMockNotificationRepository must not be instantiated outside development/test environments.',
      );
    }
    this.items = seed.map((item) => ({...item}));
  }

  async getNotifications(
    userId: string,
    profileId: string,
    options?: NotificationQueryOptions,
  ): Promise<AppNotification[]> {
    let filtered = this.items.filter(
      (n) => n.userId === userId && (!n.profileId || n.profileId === profileId),
    );
    if (options?.status) {
      filtered = filtered.filter((n) => n.status === options.status);
    }
    if (options?.type) {
      filtered = filtered.filter((n) => n.type === options.type);
    }
    if (options?.limit && options.limit > 0) {
      filtered = filtered.slice(0, options.limit);
    }
    return filtered;
  }

  async getUnreadCount(userId: string, profileId: string): Promise<number> {
    return this.items.filter(
      (n) =>
        n.userId === userId &&
        (!n.profileId || n.profileId === profileId) &&
        n.status === 'UNREAD',
    ).length;
  }

  async markAsRead(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void> {
    const target = this.items.find(
      (n) =>
        n.id === notificationId &&
        n.userId === userId &&
        (!n.profileId || n.profileId === profileId),
    );
    if (target) {
      target.status = 'READ';
      target.readAt = new Date().toISOString();
    }
  }

  async markAllAsRead(userId: string, profileId: string): Promise<void> {
    const now = new Date().toISOString();
    for (const item of this.items) {
      if (
        item.userId === userId &&
        (!item.profileId || item.profileId === profileId) &&
        item.status === 'UNREAD'
      ) {
        item.status = 'READ';
        item.readAt = now;
      }
    }
  }
}
