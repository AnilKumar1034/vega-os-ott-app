/**
 * Notification Center Presentation, Category Mapping & Formatting Helpers (Day 3)
 * Pure UI helpers — no direct Firestore access.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {Routes, RouteName} from '../../../constants/routes';
import {
  AppNotification,
  NotificationType,
} from '../types/notification.types';

export type NotificationCategoryKey =
  | 'ALL'
  | 'NEW_RELEASES'
  | 'EPISODES'
  | 'WATCH_PARTY'
  | 'ACCOUNT';

export interface NotificationCategoryOption {
  key: NotificationCategoryKey;
  label: string;
  types: readonly NotificationType[];
}

export const NOTIFICATION_CATEGORIES: readonly NotificationCategoryOption[] = [
  {
    key: 'ALL',
    label: 'All',
    types: [
      'NEW_RELEASE',
      'NEW_SEASON',
      'NEW_EPISODE',
      'CONTINUE_WATCHING',
      'WATCH_PARTY_INVITATION',
      'WATCH_PARTY_ACTIVITY',
      'SUBSCRIPTION',
      'ACCOUNT',
    ],
  },
  {
    key: 'NEW_RELEASES',
    label: 'New Releases',
    types: ['NEW_RELEASE', 'NEW_SEASON'],
  },
  {
    key: 'EPISODES',
    label: 'Episodes',
    types: ['NEW_EPISODE', 'CONTINUE_WATCHING'],
  },
  {
    key: 'WATCH_PARTY',
    label: 'Watch Party',
    types: ['WATCH_PARTY_INVITATION', 'WATCH_PARTY_ACTIVITY'],
  },
  {
    key: 'ACCOUNT',
    label: 'Account',
    types: ['SUBSCRIPTION', 'ACCOUNT'],
  },
] as const;

const TYPE_LABEL_MAP: Record<NotificationType, string> = {
  NEW_RELEASE: 'NEW RELEASE',
  NEW_SEASON: 'NEW SEASON',
  NEW_EPISODE: 'NEW EPISODE',
  WATCH_PARTY_INVITATION: 'WATCH PARTY INVITE',
  WATCH_PARTY_ACTIVITY: 'WATCH PARTY',
  CONTINUE_WATCHING: 'CONTINUE WATCHING',
  SUBSCRIPTION: 'SUBSCRIPTION',
  ACCOUNT: 'ACCOUNT',
};

const TYPE_ICON_MAP: Record<NotificationType, string> = {
  NEW_RELEASE: '🎬',
  NEW_SEASON: '📺',
  NEW_EPISODE: '▶',
  WATCH_PARTY_INVITATION: '🎉',
  WATCH_PARTY_ACTIVITY: '💬',
  CONTINUE_WATCHING: '⏯',
  SUBSCRIPTION: '★',
  ACCOUNT: '⚙',
};

export const getNotificationCategoryLabel = (type: NotificationType): string =>
  TYPE_LABEL_MAP[type] ?? 'NOTIFICATION';

export const getNotificationIconGlyph = (type: NotificationType): string =>
  TYPE_ICON_MAP[type] ?? '🔔';

export const formatNotificationRelativeTime = (
  isoTimestamp?: string,
  nowMs: number = Date.now(),
): string => {
  if (!isoTimestamp) {
    return 'Recently';
  }
  const parsedMs = Date.parse(isoTimestamp);
  if (Number.isNaN(parsedMs)) {
    return 'Recently';
  }
  const diffSeconds = Math.max(0, Math.floor((nowMs - parsedMs) / 1000));
  if (diffSeconds < 60) {
    return 'Just now';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  return new Date(parsedMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

export const filterNotificationsForView = (
  notifications: readonly AppNotification[],
  category: NotificationCategoryKey,
  unreadOnly: boolean,
): AppNotification[] => {
  const categoryConfig = NOTIFICATION_CATEGORIES.find((c) => c.key === category);
  return notifications.filter((item) => {
    if (unreadOnly && item.status !== 'UNREAD') {
      return false;
    }
    if (category === 'ALL' || !categoryConfig) {
      return true;
    }
    return categoryConfig.types.includes(item.type);
  });
};

export interface NotificationNavigationResolution {
  supported: boolean;
  routeName?: RouteName;
  params?: Record<string, unknown>;
  message?: string;
}

export const resolveNotificationAction = (
  notification: AppNotification,
): NotificationNavigationResolution => {
  const target = notification.actionTarget;
  const actionType = target?.type ?? notification.actionType;

  if (!actionType || actionType === 'NONE') {
    return {
      supported: false,
      message: 'This notification has no linked action.',
    };
  }

  if (actionType === 'OPEN_SUBSCRIPTION') {
    return {
      supported: true,
      routeName: Routes.Subscription,
      params: {sourceScreen: 'Notifications'},
    };
  }

  if (actionType === 'OPEN_ACCOUNT') {
    return {
      supported: true,
      routeName: Routes.Settings,
    };
  }

  if (actionType === 'JOIN_WATCH_PARTY') {
    const code = target?.roomCode;
    return {
      supported: true,
      routeName: Routes.WatchPartyJoin,
      params: code ? {initialCode: code} : undefined,
    };
  }

  if (actionType === 'OPEN_WATCH_PARTY_LOBBY' && (target?.watchPartyId || notification.watchPartyId)) {
    return {
      supported: true,
      routeName: Routes.WatchPartyLobby,
      params: {roomId: target?.watchPartyId ?? notification.watchPartyId},
    };
  }

  if (actionType === 'RESUME_PLAYBACK') {
    return {
      supported: true,
      routeName: Routes.ContinueWatching,
    };
  }

  return {
    supported: false,
    message: 'Direct navigation for this notification will be available soon.',
  };
};
