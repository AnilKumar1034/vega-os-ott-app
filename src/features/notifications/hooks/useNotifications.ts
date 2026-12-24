/**
 * useNotifications Hook (Day 3)
 * Connects NotificationCenterScreen to Day 2 NotificationService,
 * AuthProvider, and ProfileProvider without direct Firestore access.
 * LogiXstream Amazon Vega OS React Native Application
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useAuth} from '../../../context/authContext';
import {useProfile} from '../../../profiles/hooks/useProfile';
import {buildDevMockNotificationsForContext} from '../mocks/notification.mock';
import {notificationService} from '../services/notificationService';
import {
  AppNotification,
  NotificationServiceContext,
} from '../types/notification.types';
import {normalizeNotificationError} from '../utils/notificationErrors';

export type NotificationScreenStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'error';

export interface UseNotificationsResult {
  notifications: AppNotification[];
  unreadCount: number;
  status: NotificationScreenStatus;
  isLoading: boolean;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  isMutating: boolean;
  isDevPreview: boolean;
  hasMore: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<boolean>;
  markAllAsRead: () => Promise<boolean>;
  deleteNotification: (notificationId: string) => Promise<boolean>;
  loadDevPreview: () => void;
}

const dedupeNotifications = (
  existing: AppNotification[],
  incoming: AppNotification[],
): AppNotification[] => {
  const seen = new Set(existing.map((n) => n.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
};

export const useNotifications = (): UseNotificationsResult => {
  const {user} = useAuth();
  const {activeProfile} = useProfile();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [status, setStatus] = useState<NotificationScreenStatus>('idle');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isDevPreview, setIsDevPreview] = useState(false);

  const activeFetchKeyRef = useRef<string | null>(null);
  const pendingReadIdsRef = useRef<Set<string>>(new Set());
  const pendingDeleteIdsRef = useRef<Set<string>>(new Set());

  const context: NotificationServiceContext | null = useMemo(
    () =>
      user?.uid && activeProfile?.id
        ? {
            userId: user.uid,
            profileId: activeProfile.id,
            isKidsProfile: Boolean(activeProfile.isKids),
          }
        : null,
    [user?.uid, activeProfile?.id, activeProfile?.isKids],
  );

  const contextKey = context ? `${context.userId}::${context.profileId}` : null;

  const loadInitial = useCallback(
    async (isManualRefresh = false) => {
      if (!context || !contextKey) {
        setNotifications([]);
        setUnreadCount(0);
        setHasMore(false);
        setNextCursor(undefined);
        setError(null);
        setStatus('empty');
        return;
      }

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setStatus('loading');
      }
      setError(null);
      setActionError(null);
      setIsDevPreview(false);

      try {
        const [page, count] = await Promise.all([
          notificationService.getNotificationsPage(context),
          notificationService.getUnreadCount(context),
        ]);

        setNotifications(page.items);
        setUnreadCount(count);
        setHasMore(page.hasMore);
        setNextCursor(page.nextCursor);
        setStatus(page.items.length === 0 ? 'empty' : 'success');
      } catch (err) {
        const normalized = normalizeNotificationError(err);
        if (normalized.code === 'STALE_CONTEXT') {
          return;
        }
        setError(normalized.message || 'Failed to load notifications.');
        setStatus('error');
      } finally {
        setIsRefreshing(false);
      }
    },
    [context, contextKey],
  );

  useEffect(() => {
    if (!contextKey) {
      activeFetchKeyRef.current = null;
      setNotifications([]);
      setUnreadCount(0);
      setHasMore(false);
      setNextCursor(undefined);
      setError(null);
      setActionError(null);
      setStatus('empty');
      return;
    }

    if (activeFetchKeyRef.current === contextKey) {
      return;
    }
    activeFetchKeyRef.current = contextKey;
    pendingReadIdsRef.current.clear();
    pendingDeleteIdsRef.current.clear();
    loadInitial(false);
  }, [contextKey, loadInitial]);

  const refresh = useCallback(async () => {
    await loadInitial(true);
  }, [loadInitial]);

  const loadMore = useCallback(async () => {
    if (!context || !hasMore || !nextCursor || isLoadingMore) {
      return;
    }
    setIsLoadingMore(true);
    setActionError(null);
    try {
      const page = await notificationService.getNotificationsPage(context, {
        cursor: nextCursor,
      });
      setNotifications((prev) => dedupeNotifications(prev, page.items));
      setHasMore(page.hasMore);
      setNextCursor(page.nextCursor);
    } catch (err) {
      const normalized = normalizeNotificationError(err);
      if (normalized.code !== 'STALE_CONTEXT') {
        setActionError(normalized.message || 'Failed to load more notifications.');
      }
    } finally {
      setIsLoadingMore(false);
    }
  }, [context, hasMore, nextCursor, isLoadingMore]);

  const markAsRead = useCallback(
    async (notificationId: string): Promise<boolean> => {
      if (!context || pendingReadIdsRef.current.has(notificationId)) {
        return false;
      }
      const target = notifications.find((n) => n.id === notificationId);
      if (!target || target.status === 'READ') {
        return true;
      }

      pendingReadIdsRef.current.add(notificationId);
      setActionError(null);
      try {
        if (!isDevPreview) {
          await notificationService.markAsRead(context, notificationId);
        }
        const nowIso = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notificationId
              ? {...item, status: 'READ', readAt: nowIso}
              : item,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        return true;
      } catch (err) {
        const normalized = normalizeNotificationError(err);
        if (normalized.code !== 'STALE_CONTEXT') {
          setActionError(
            normalized.message || 'Failed to mark notification as read.',
          );
        }
        return false;
      } finally {
        pendingReadIdsRef.current.delete(notificationId);
      }
    },
    [context, isDevPreview, notifications],
  );

  const markAllAsRead = useCallback(async (): Promise<boolean> => {
    if (!context || unreadCount === 0 || isMutating) {
      return false;
    }
    setIsMutating(true);
    setActionError(null);
    try {
      if (!isDevPreview) {
        await notificationService.markAllAsRead(context);
      }
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((item) =>
          item.status === 'UNREAD'
            ? {...item, status: 'READ', readAt: nowIso}
            : item,
        ),
      );
      setUnreadCount(0);
      return true;
    } catch (err) {
      const normalized = normalizeNotificationError(err);
      if (normalized.code !== 'STALE_CONTEXT') {
        setActionError(
          normalized.message || 'Failed to mark all notifications as read.',
        );
      }
      return false;
    } finally {
      setIsMutating(false);
    }
  }, [context, isDevPreview, unreadCount, isMutating]);

  const deleteNotification = useCallback(
    async (notificationId: string): Promise<boolean> => {
      if (!context || pendingDeleteIdsRef.current.has(notificationId)) {
        return false;
      }
      const target = notifications.find((n) => n.id === notificationId);
      pendingDeleteIdsRef.current.add(notificationId);
      setIsMutating(true);
      setActionError(null);
      try {
        if (!isDevPreview) {
          await notificationService.deleteNotification(context, notificationId);
        }
        setNotifications((prev) => {
          const next = prev.filter((item) => item.id !== notificationId);
          if (next.length === 0) {
            setStatus('empty');
          }
          return next;
        });
        if (target?.status === 'UNREAD') {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
        return true;
      } catch (err) {
        const normalized = normalizeNotificationError(err);
        if (normalized.code !== 'STALE_CONTEXT') {
          setActionError(
            normalized.message || 'Failed to delete notification.',
          );
        }
        return false;
      } finally {
        pendingDeleteIdsRef.current.delete(notificationId);
        setIsMutating(false);
      }
    },
    [context, isDevPreview, notifications],
  );

  const loadDevPreview = useCallback(() => {
    if (typeof __DEV__ === 'undefined' || !__DEV__) {
      return;
    }
    const uid = context?.userId ?? 'dev_user_1';
    const pid = context?.profileId ?? 'dev_profile_1';
    const demoItems = buildDevMockNotificationsForContext(
      uid,
      pid,
      Boolean(context?.isKidsProfile),
    );
    setIsDevPreview(true);
    setError(null);
    setActionError(null);
    setHasMore(false);
    setNextCursor(undefined);
    setNotifications(demoItems);
    setUnreadCount(demoItems.filter((n) => n.status === 'UNREAD').length);
    setStatus(demoItems.length === 0 ? 'empty' : 'success');
  }, [context]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  return {
    notifications,
    unreadCount,
    status,
    isLoading: status === 'loading',
    isRefreshing,
    isLoadingMore,
    isMutating,
    isDevPreview,
    hasMore,
    error,
    actionError,
    clearActionError,
    refresh,
    loadMore,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    loadDevPreview,
  };
};
