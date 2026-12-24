/**
 * In-App Notification Center Public Barrel (Day 1 Foundation)
 * Note: Development-only mocks are intentionally NOT re-exported from the
 * production barrel to prevent accidental production usage.
 * LogiXstream Amazon Vega OS React Native Application
 */

export * from './types/notification.types';
export * from './constants/notification.constants';
export * from './utils/notificationMapper';
export * from './utils/notificationValidator';
export * from './utils/notificationEventMapping';
export * from './utils/notificationErrors';
export * from './utils/notificationPresentation';
export {
  FirebaseNotificationRepository,
  getNotificationFirebaseApp,
  notificationRepository,
} from './services/notificationRepository';
export {
  NotificationService,
  notificationService,
} from './services/notificationService';
export {
  resolveAndNavigateNotification,
} from './services/notificationNavigation';
export type {
  NotificationNavigationContext,
  NotificationNavigationFailureReason,
  NotificationNavigationResult,
} from './services/notificationNavigation';
export {useNotifications} from './hooks/useNotifications';
export {NotificationCard} from './components/NotificationCard';
export {NotificationConfirmDialog} from './components/NotificationConfirmDialog';
export {NotificationCenterScreen} from './screens/NotificationCenterScreen';
