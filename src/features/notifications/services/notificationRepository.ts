/**
 * Notification Repository Foundation (Day 1)
 * Reuses existing Firebase App initialization (without duplicating apps)
 * and establishes the repository contract for Day 2 Firestore integration.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {firebaseConfig} from '../../../config/firebaseConfig';
import {
  AppNotification,
  NotificationQueryOptions,
  NotificationRepository,
} from '../types/notification.types';
import {assertValidNotificationId} from '../utils/notificationValidator';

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
  async getNotifications(
    userId: string,
    profileId: string,
    _options?: NotificationQueryOptions,
  ): Promise<AppNotification[]> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');
    throw new Error(
      'NOT_IMPLEMENTED_DAY_1: FirebaseNotificationRepository.getNotifications will be implemented in Day 2.',
    );
  }

  async getUnreadCount(userId: string, profileId: string): Promise<number> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');
    throw new Error(
      'NOT_IMPLEMENTED_DAY_1: FirebaseNotificationRepository.getUnreadCount will be implemented in Day 2.',
    );
  }

  async markAsRead(
    userId: string,
    profileId: string,
    notificationId: string,
  ): Promise<void> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');
    assertValidNotificationId(notificationId, 'notificationId');
    throw new Error(
      'NOT_IMPLEMENTED_DAY_1: FirebaseNotificationRepository.markAsRead will be implemented in Day 2.',
    );
  }

  async markAllAsRead(userId: string, profileId: string): Promise<void> {
    assertValidNotificationId(userId, 'userId');
    assertValidNotificationId(profileId, 'profileId');
    throw new Error(
      'NOT_IMPLEMENTED_DAY_1: FirebaseNotificationRepository.markAllAsRead will be implemented in Day 2.',
    );
  }
}

export const notificationRepository: NotificationRepository =
  new FirebaseNotificationRepository();
