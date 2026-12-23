/**
 * Notification Repository Singleton Export (Day 2)
 * LogiXstream Amazon Vega OS React Native Application
 */

import {NotificationRepository} from '../types/notification.types';
import {
  FirebaseNotificationRepository,
  getNotificationFirebaseApp,
} from './firebaseNotificationRepository';

export {FirebaseNotificationRepository, getNotificationFirebaseApp};

export const notificationRepository: NotificationRepository =
  new FirebaseNotificationRepository();
