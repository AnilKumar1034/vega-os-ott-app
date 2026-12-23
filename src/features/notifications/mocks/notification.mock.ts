/**
 * Development-Only Mock Notification Data & Repository (Day 1–3)
 * Strictly isolated from production FirebaseNotificationRepository.
 * Never use in production builds.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  AppNotification,
  NotificationPageResult,
  NotificationQueryOptions,
  NotificationRepository,
} from '../types/notification.types';
import {isNotificationAllowedForProfile} from '../utils/notificationValidator';

const minutesAgoIso = (mins: number): string =>
  new Date(Date.now() - mins * 60 * 1000).toISOString();

export const DEV_ONLY_MOCK_NOTIFICATIONS: readonly AppNotification[] = [
  {
    id: 'mock_new_episode_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'NEW_EPISODE',
    status: 'UNREAD',
    title: 'Stranger Things — New Episode Available',
    message: 'Season 5, Episode 4 is now streaming in 4K HDR.',
    contentId: 'stranger-things-s5e4',
    contentType: 'EPISODE',
    actionType: 'OPEN_CONTENT',
    actionTarget: {
      type: 'OPEN_CONTENT',
      contentId: 'stranger-things-s5e4',
      contentType: 'EPISODE',
      seriesId: 'stranger-things',
      seasonNumber: 5,
      episodeNumber: 4,
    },
    createdAt: minutesAgoIso(18),
  },
  {
    id: 'mock_watch_party_invite_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'WATCH_PARTY_INVITATION',
    status: 'UNREAD',
    title: 'Watch Party Invitation from Alex',
    message: 'Join room VEG42P to watch Angel One together.',
    watchPartyId: 'room_veg42p',
    actionType: 'JOIN_WATCH_PARTY',
    actionTarget: {
      type: 'JOIN_WATCH_PARTY',
      watchPartyId: 'room_veg42p',
      roomCode: 'VEG42P',
    },
    createdAt: minutesAgoIso(45),
  },
  {
    id: 'mock_new_release_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'NEW_RELEASE',
    status: 'UNREAD',
    title: 'New Movie: Angel One',
    message: 'Now available to stream in 4K Ultra HD with Dolby Audio.',
    contentId: 'angel-one',
    contentType: 'MOVIE',
    actionType: 'OPEN_CONTENT',
    actionTarget: {
      type: 'OPEN_CONTENT',
      contentId: 'angel-one',
      contentType: 'MOVIE',
    },
    createdAt: minutesAgoIso(120),
  },
  {
    id: 'mock_new_season_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'NEW_SEASON',
    status: 'UNREAD',
    title: 'New Season: The Expanse Season 6',
    message: 'All episodes of the new season are now ready to watch.',
    contentId: 'the-expanse-s6',
    contentType: 'SERIES',
    actionType: 'OPEN_CONTENT',
    actionTarget: {
      type: 'OPEN_CONTENT',
      contentId: 'the-expanse-s6',
      contentType: 'SERIES',
      seriesId: 'the-expanse',
      seasonNumber: 6,
    },
    createdAt: minutesAgoIso(300),
  },
  {
    id: 'mock_continue_watching_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'CONTINUE_WATCHING',
    status: 'READ',
    title: 'Pick Up Where You Left Off',
    message: 'Resume Big Buck Bunny from 14:20.',
    contentId: 'big-buck-bunny',
    contentType: 'MOVIE',
    actionType: 'RESUME_PLAYBACK',
    actionTarget: {
      type: 'RESUME_PLAYBACK',
      contentId: 'big-buck-bunny',
      contentType: 'MOVIE',
      resumePositionSeconds: 860,
    },
    createdAt: minutesAgoIso(60 * 24),
    readAt: minutesAgoIso(60 * 20),
  },
  {
    id: 'mock_watch_party_activity_1',
    userId: 'dev_user_1',
    profileId: 'dev_profile_1',
    scope: 'PROFILE',
    type: 'WATCH_PARTY_ACTIVITY',
    status: 'READ',
    title: 'Watch Party Poll Closed',
    message: 'Trivia round ended in your Watch Party room.',
    watchPartyId: 'room_veg42p',
    actionType: 'OPEN_WATCH_PARTY_LOBBY',
    actionTarget: {
      type: 'OPEN_WATCH_PARTY_LOBBY',
      watchPartyId: 'room_veg42p',
    },
    createdAt: minutesAgoIso(60 * 30),
    readAt: minutesAgoIso(60 * 26),
  },
  {
    id: 'mock_subscription_1',
    userId: 'dev_user_1',
    scope: 'USER',
    type: 'SUBSCRIPTION',
    status: 'UNREAD',
    title: 'Premium Plan Active',
    message: 'Your LogiXstream Premium subscription renewed successfully.',
    actionType: 'OPEN_SUBSCRIPTION',
    actionTarget: {
      type: 'OPEN_SUBSCRIPTION',
    },
    createdAt: minutesAgoIso(60 * 48),
  },
  {
    id: 'mock_account_1',
    userId: 'dev_user_1',
    scope: 'USER',
    type: 'ACCOUNT',
    status: 'READ',
    title: 'Profile Preferences Updated',
    message: 'Playback and notification settings were updated for your account.',
    actionType: 'OPEN_ACCOUNT',
    actionTarget: {
      type: 'OPEN_ACCOUNT',
    },
    createdAt: minutesAgoIso(60 * 72),
    readAt: minutesAgoIso(60 * 70),
  },
] as const;

/**
 * @devOnly Builds in-memory mock notifications bound to the active user/profile
 * for local UI inspection without writing anything to Firestore.
 */
export const buildDevMockNotificationsForContext = (
  userId: string,
  profileId: string,
  isKidsProfile: boolean = false,
): AppNotification[] => {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    return [];
  }
  return DEV_ONLY_MOCK_NOTIFICATIONS.filter((item) =>
    isNotificationAllowedForProfile(item, isKidsProfile),
  ).map((item) => ({
    ...item,
    userId,
    ...(item.scope === 'PROFILE' ? {profileId} : {}),
  }));
};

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

  async getNotificationsPage(
    userId: string,
    profileId: string,
    options?: NotificationQueryOptions,
  ): Promise<NotificationPageResult> {
    const items = await this.getNotifications(userId, profileId, options);
    return {
      items,
      hasMore: false,
      nextCursor: undefined,
    };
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

  async deleteNotification(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void> {
    this.items = this.items.filter(
      (n) =>
        !(
          n.id === notificationId &&
          n.userId === userId &&
          (!n.profileId || n.profileId === profileId)
        ),
    );
  }
}
