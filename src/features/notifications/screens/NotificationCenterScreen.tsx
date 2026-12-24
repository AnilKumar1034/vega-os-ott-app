/**
 * NotificationCenterScreen (Day 3)
 * Professional Amazon Vega TV Notification Center with D-pad navigation,
 * category filtering, read/unread management, delete confirmation, and analytics.
 * LogiXstream Amazon Vega OS React Native Application
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  ImageBackground,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {
  TVFocusGuideView,
  useTVEventHandler,
} from '@amazon-devices/react-native-kepler';
import {AnalyticsEvent, analyticsService} from '../../../analytics';
import {SideMenu} from '../../../components/molecules/SideMenu';
import {Routes} from '../../../constants/routes';
import {useAuth} from '../../../context/authContext';
import {useProfile} from '../../../profiles/hooks/useProfile';
import {colors} from '../../../theme/colors';
import {
  isBackEvent,
  isKeyDown,
  isSelectEvent,
} from '../../../utils/inputUtils';
import {NotificationCard} from '../components/NotificationCard';
import {NotificationConfirmDialog} from '../components/NotificationConfirmDialog';
import {useNotifications} from '../hooks/useNotifications';
import {resolveAndNavigateNotification} from '../services/notificationNavigation';
import {styles} from '../styles/notificationCenter.styles';
import {AppNotification} from '../types/notification.types';
import {
  filterNotificationsForView,
  NOTIFICATION_CATEGORIES,
  NotificationCategoryKey,
} from '../utils/notificationPresentation';

const useSafeNavigation = () => {
  try {
    return useNavigation<any>();
  } catch {
    return {
      navigate: () => {},
      goBack: () => {},
      canGoBack: () => false,
    } as any;
  }
};

const useSafeFocusEffect = (effect: () => void | (() => void)) => {
  try {
    useFocusEffect(effect);
  } catch {
    // Fallback when rendered in unit tests without NavigationContainer
  }
};

type ConfirmDialogState =
  | {kind: 'markAll'}
  | {kind: 'delete'; notification: AppNotification}
  | null;

export const NotificationCenterScreen = () => {
  const navigation = useSafeNavigation();
  const {user, userProfile} = useAuth();
  const {activeProfile} = useProfile();
  const {
    notifications,
    unreadCount,
    status,
    isLoading,
    isRefreshing,
    isLoadingMore,
    isMutating,
    isDevPreview,
    hasMore,
    error,
    actionError,
    refresh,
    loadMore,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    loadDevPreview,
  } = useNotifications();

  const [isMenuExpanded, setIsMenuExpanded] = useState(false);
  const [selectedCategory, setSelectedCategory] =
    useState<NotificationCategoryKey>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [focusedElementId, setFocusedElementId] = useState<string>('category-ALL');
  const [lastFocusedCardIndex, setLastFocusedCardIndex] = useState<number>(0);
  const [focusTargetOverride, setFocusTargetOverride] = useState<string | null>(
    'category-ALL',
  );
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isResolvingAction, setIsResolvingAction] = useState(false);

  const hasTrackedOpenRef = useRef(false);
  const lastErrorTrackedRef = useRef<string | null>(null);
  const isFirstFocusRef = useRef(true);
  const isActionInFlightRef = useRef(false);

  useEffect(() => {
    if (hasTrackedOpenRef.current) {
      return;
    }
    hasTrackedOpenRef.current = true;
    analyticsService
      .track(AnalyticsEvent.NOTIFICATION_CENTER_OPENED, {
        source_screen: 'Notifications',
        profile_id: activeProfile?.id,
        profile_type: activeProfile?.isKids ? 'kids' : 'adult',
      })
      .catch(() => {});
  }, [activeProfile?.id, activeProfile?.isKids]);

  useEffect(() => {
    if (status === 'error' && error && lastErrorTrackedRef.current !== error) {
      lastErrorTrackedRef.current = error;
      analyticsService
        .track(AnalyticsEvent.NOTIFICATION_CENTER_ERROR, {
          error_message: error,
        })
        .catch(() => {});
    } else if (status === 'success' || status === 'empty') {
      lastErrorTrackedRef.current = null;
    }
  }, [status, error]);

  // Reset UI filters when switching profiles
  useEffect(() => {
    setSelectedCategory('ALL');
    setUnreadOnly(false);
    setConfirmDialog(null);
    setInfoMessage(null);
    setLastFocusedCardIndex(0);
    setFocusTargetOverride('category-ALL');
  }, [activeProfile?.id]);

  // Restore focus when returning to NotificationCenterScreen from another route
  useSafeFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false;
        return;
      }
      setFocusTargetOverride(focusedElementId || 'category-ALL');
    }, [focusedElementId]),
  );

  const filteredNotifications = useMemo(
    () =>
      filterNotificationsForView(notifications, selectedCategory, unreadOnly),
    [notifications, selectedCategory, unreadOnly],
  );

  // Recover focus safely when dynamic list shrinks or becomes empty
  useEffect(() => {
    if (focusedElementId.startsWith('card-')) {
      const idx = Number(focusedElementId.replace('card-', ''));
      if (filteredNotifications.length === 0) {
        setLastFocusedCardIndex(0);
        setFocusTargetOverride(
          selectedCategory !== 'ALL' ? 'show-all' : 'category-ALL',
        );
      } else if (idx >= filteredNotifications.length) {
        const nextIdx = filteredNotifications.length - 1;
        setLastFocusedCardIndex(nextIdx);
        setFocusTargetOverride(`card-${nextIdx}`);
      }
    }
  }, [filteredNotifications.length, focusedElementId, selectedCategory]);

  useTVEventHandler((evt) => {
    if (!evt || !isKeyDown(evt.eventKeyAction)) {
      return;
    }
    const type = evt.eventType?.toLowerCase();
    if (confirmDialog) {
      return;
    }
    if (isBackEvent(type)) {
      if (isMenuExpanded) {
        setIsMenuExpanded(false);
      } else if (navigation.canGoBack?.()) {
        navigation.goBack();
      } else {
        setIsMenuExpanded(true);
      }
      return;
    }
    if (isMenuExpanded || !isSelectEvent(type)) {
      return;
    }
    if (focusedElementId === 'unread-toggle') {
      setUnreadOnly((prev) => !prev);
    } else if (focusedElementId === 'refresh' && !isRefreshing && !isLoading) {
      handleRefresh();
    } else if (
      focusedElementId === 'mark-all' &&
      unreadCount > 0 &&
      !isMutating &&
      !isLoading
    ) {
      setConfirmDialog({kind: 'markAll'});
    } else if (focusedElementId.startsWith('category-')) {
      const cat = focusedElementId.replace(
        'category-',
        '',
      ) as NotificationCategoryKey;
      handleCategorySelect(cat);
    } else if (focusedElementId === 'retry') {
      handleRefresh();
    } else if (focusedElementId === 'show-all') {
      setUnreadOnly(false);
      handleCategorySelect('ALL');
    } else if (focusedElementId === 'load-demo') {
      loadDevPreview();
    } else if (focusedElementId === 'load-more' && !isLoadingMore) {
      loadMore();
    }
  });

  const handleCategorySelect = useCallback((category: NotificationCategoryKey) => {
    setSelectedCategory(category);
    setInfoMessage(null);
    setLastFocusedCardIndex(0);
    setFocusTargetOverride(`category-${category}`);
    analyticsService
      .track(AnalyticsEvent.NOTIFICATION_CATEGORY_SELECTED, {
        category,
      })
      .catch(() => {});
  }, []);

  const handleRefresh = useCallback(async () => {
    setInfoMessage(null);
    analyticsService
      .track(AnalyticsEvent.NOTIFICATION_REFRESH_CLICKED, {
        category: selectedCategory,
      })
      .catch(() => {});
    await refresh();
  }, [refresh, selectedCategory]);

  const handleNotificationPress = useCallback(
    async (notification: AppNotification, index: number) => {
      if (isActionInFlightRef.current) {
        return;
      }
      isActionInFlightRef.current = true;
      setIsResolvingAction(true);
      setInfoMessage(null);
      setLastFocusedCardIndex(index);
      setFocusTargetOverride(`card-${index}`);

      try {
        const result = await resolveAndNavigateNotification(notification, {
          userId: user?.uid,
          userProfile,
          activeProfile,
          navigate: navigation.navigate,
          allowDevMockResume: isDevPreview,
        });

        analyticsService
          .track(AnalyticsEvent.NOTIFICATION_ACTION_SELECTED, {
            notification_id: notification.id,
            notification_type: notification.type,
            action_type: notification.actionType,
            supported: result.success,
          })
          .catch(() => {});

        if (result.success) {
          if (notification.status === 'UNREAD') {
            const ok = await markAsRead(notification.id);
            if (ok) {
              analyticsService
                .track(AnalyticsEvent.NOTIFICATION_MARKED_READ, {
                  notification_id: notification.id,
                  notification_type: notification.type,
                })
                .catch(() => {});
            }
          }
        } else {
          setInfoMessage(result.message);
        }
      } finally {
        isActionInFlightRef.current = false;
        setIsResolvingAction(false);
      }
    },
    [
      activeProfile,
      isDevPreview,
      markAsRead,
      navigation.navigate,
      user?.uid,
      userProfile,
    ],
  );

  const handleConfirmDialog = useCallback(async () => {
    if (!confirmDialog) {
      return;
    }
    const current = confirmDialog;
    setConfirmDialog(null);

    if (current.kind === 'markAll') {
      const ok = await markAllAsRead();
      if (ok) {
        analyticsService
          .track(AnalyticsEvent.NOTIFICATION_MARK_ALL_READ, {
            unread_count: unreadCount,
          })
          .catch(() => {});
      }
      setFocusTargetOverride('mark-all');
      return;
    }

    if (current.kind === 'delete') {
      const deletedIdx = filteredNotifications.findIndex(
        (n) => n.id === current.notification.id,
      );
      const ok = await deleteNotification(current.notification.id);
      if (ok) {
        analyticsService
          .track(AnalyticsEvent.NOTIFICATION_DELETED, {
            notification_id: current.notification.id,
            notification_type: current.notification.type,
          })
          .catch(() => {});
        const remainingCount = filteredNotifications.length - 1;
        if (remainingCount <= 0) {
          setFocusTargetOverride(
            selectedCategory !== 'ALL' ? 'show-all' : 'category-ALL',
          );
        } else {
          const nextIdx = Math.max(0, Math.min(deletedIdx, remainingCount - 1));
          setLastFocusedCardIndex(nextIdx);
          setFocusTargetOverride(`card-${nextIdx}`);
        }
      }
    }
  }, [
    confirmDialog,
    deleteNotification,
    filteredNotifications,
    markAllAsRead,
    selectedCategory,
    unreadCount,
  ]);

  const renderItem = useCallback(
    ({item, index}: {item: AppNotification; index: number}) => (
      <NotificationCard
        notification={item}
        disabled={isMutating || isResolvingAction}
        hasTVPreferredFocus={
          !isMenuExpanded &&
          !confirmDialog &&
          focusTargetOverride === `card-${index}`
        }
        onFocus={() => {
          setIsMenuExpanded(false);
          setFocusedElementId(`card-${index}`);
          setLastFocusedCardIndex(index);
        }}
        onPress={(notif) => handleNotificationPress(notif, index)}
        onDeletePress={(notif) => {
          setLastFocusedCardIndex(index);
          setConfirmDialog({kind: 'delete', notification: notif});
        }}
      />
    ),
    [
      confirmDialog,
      focusTargetOverride,
      handleNotificationPress,
      isMenuExpanded,
      isMutating,
      isResolvingAction,
    ],
  );

  return (
    <ImageBackground
      source={require('../../../assets/background.png')}
      style={styles.background}>
      <SideMenu
        activeRoute={Routes.Notifications}
        isExpanded={isMenuExpanded}
        onMenuFocus={() => setIsMenuExpanded(true)}
        onMenuBlur={() => setIsMenuExpanded(false)}
        preferActiveFocus={isMenuExpanded}
      />

      <TVFocusGuideView
        autoFocus={!isMenuExpanded && !confirmDialog}
        style={styles.mainContainer}
        testID="notifications-screen">
        {/* Header Section */}
        <View style={styles.headerRow}>
          <View style={styles.headerTextGroup}>
            <Text style={styles.title}>Notification Center</Text>
            <Text style={styles.subtitle}>
              Stay updated with the latest entertainment and account activities.
            </Text>
          </View>

          <View style={styles.headerActionsGroup}>
            <View style={styles.countPill} testID="notification-total-count">
              <Text style={styles.countPillText}>
                Total: {notifications.length}
              </Text>
            </View>
            <View
              style={[
                styles.countPill,
                unreadCount > 0 && styles.countPillUnread,
              ]}
              testID="notification-unread-count">
              <Text style={styles.countPillText}>Unread: {unreadCount}</Text>
            </View>

            <TouchableOpacity
              testID="notification-unread-toggle"
              focusable={true}
              activeOpacity={1}
              onFocus={() => {
                setIsMenuExpanded(false);
                setFocusedElementId('unread-toggle');
              }}
              onPress={() => setUnreadOnly((prev) => !prev)}
              style={[
                styles.actionButton,
                unreadOnly && styles.actionButtonActive,
                focusedElementId === 'unread-toggle' &&
                  styles.actionButtonFocused,
              ]}>
              <Text style={styles.actionButtonText}>
                {unreadOnly ? 'Unread Only: On' : 'Unread Only'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="notification-refresh-button"
              disabled={isRefreshing || isLoading}
              focusable={!(isRefreshing || isLoading)}
              activeOpacity={1}
              onFocus={() => {
                setIsMenuExpanded(false);
                setFocusedElementId('refresh');
              }}
              onPress={handleRefresh}
              style={[
                styles.actionButton,
                focusedElementId === 'refresh' && styles.actionButtonFocused,
                (isRefreshing || isLoading) && styles.actionButtonDisabled,
              ]}>
              <Text style={styles.actionButtonText}>
                {isRefreshing ? 'Refreshing…' : 'Refresh'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="notification-mark-all-button"
              disabled={unreadCount === 0 || isMutating || isLoading}
              focusable={!(unreadCount === 0 || isMutating || isLoading)}
              activeOpacity={1}
              hasTVPreferredFocus={
                !isMenuExpanded && focusTargetOverride === 'mark-all'
              }
              onFocus={() => {
                setIsMenuExpanded(false);
                setFocusedElementId('mark-all');
              }}
              onPress={() => {
                if (unreadCount > 0 && !isMutating) {
                  setConfirmDialog({kind: 'markAll'});
                }
              }}
              style={[
                styles.actionButton,
                focusedElementId === 'mark-all' && styles.actionButtonFocused,
                (unreadCount === 0 || isMutating || isLoading) &&
                  styles.actionButtonDisabled,
              ]}>
              <Text style={styles.actionButtonText}>Mark All as Read</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Category Filter Row */}
        <TVFocusGuideView style={styles.categoryRow} autoFocus={false}>
          {NOTIFICATION_CATEGORIES.map((category) => {
            const isSelected = selectedCategory === category.key;
            const elemId = `category-${category.key}`;
            return (
              <TouchableOpacity
                key={category.key}
                testID={`notification-${elemId}`}
                focusable={true}
                activeOpacity={1}
                hasTVPreferredFocus={
                  !isMenuExpanded && focusTargetOverride === elemId
                }
                onFocus={() => {
                  setIsMenuExpanded(false);
                  setFocusedElementId(elemId);
                }}
                onPress={() => handleCategorySelect(category.key)}
                style={[
                  styles.categoryChip,
                  isSelected && styles.categoryChipSelected,
                  focusedElementId === elemId && styles.categoryChipFocused,
                ]}>
                <Text
                  style={[
                    styles.categoryChipText,
                    isSelected && styles.categoryChipTextSelected,
                  ]}>
                  {category.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </TVFocusGuideView>

        {/* Action / Info Banners */}
        {actionError && (
          <View style={styles.bannerError} testID="notification-action-error">
            <Text style={styles.bannerErrorText}>{actionError}</Text>
          </View>
        )}
        {infoMessage && (
          <View style={styles.bannerInfo} testID="notification-info-banner">
            <Text style={styles.bannerInfoText}>{infoMessage}</Text>
          </View>
        )}
        {isResolvingAction && (
          <View style={styles.bannerInfo} testID="notification-resolving-banner">
            <Text style={styles.bannerInfoText}>Opening notification…</Text>
          </View>
        )}

        {/* Content Area */}
        {isLoading ? (
          <View
            style={styles.centerStateContainer}
            testID="notification-loading-state">
            <ActivityIndicator size="large" color={colors.activeTint} />
            <Text style={styles.stateTitle}>Loading notifications…</Text>
          </View>
        ) : status === 'error' ? (
          <View
            style={styles.centerStateContainer}
            testID="notification-error-state">
            <Text style={styles.stateTitle}>Unable to load notifications</Text>
            <Text style={styles.stateSubtitle}>
              {error || 'Please check your connection and try again.'}
            </Text>
            <TouchableOpacity
              testID="notification-retry-button"
              focusable={true}
              activeOpacity={1}
              hasTVPreferredFocus={
                !isMenuExpanded && focusTargetOverride === 'retry'
              }
              onFocus={() => {
                setIsMenuExpanded(false);
                setFocusedElementId('retry');
              }}
              onPress={handleRefresh}
              style={[
                styles.actionButton,
                styles.actionButtonActive,
                focusedElementId === 'retry' && styles.actionButtonFocused,
              ]}>
              <Text style={styles.actionButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : notifications.length === 0 ? (
          <View
            style={styles.centerStateContainer}
            testID="notification-empty-state">
            <Text style={styles.stateTitle}>No notifications yet</Text>
            <Text style={styles.stateSubtitle}>
              Your latest entertainment and account updates will appear here.
            </Text>
            {typeof __DEV__ !== 'undefined' && __DEV__ && (
              <TouchableOpacity
                testID="notification-load-demo-button"
                focusable={true}
                activeOpacity={1}
                onFocus={() => {
                  setIsMenuExpanded(false);
                  setFocusedElementId('load-demo');
                }}
                onPress={loadDevPreview}
                style={[
                  styles.actionButton,
                  focusedElementId === 'load-demo' &&
                    styles.actionButtonFocused,
                ]}>
                <Text style={styles.actionButtonText}>
                  Load Demo Notifications
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View
            style={styles.centerStateContainer}
            testID="notification-filtered-empty-state">
            <Text style={styles.stateTitle}>
              No notifications in this category.
            </Text>
            <TouchableOpacity
              testID="notification-show-all-button"
              focusable={true}
              activeOpacity={1}
              hasTVPreferredFocus={
                !isMenuExpanded && focusTargetOverride === 'show-all'
              }
              onFocus={() => {
                setIsMenuExpanded(false);
                setFocusedElementId('show-all');
              }}
              onPress={() => {
                setUnreadOnly(false);
                handleCategorySelect('ALL');
              }}
              style={[
                styles.actionButton,
                styles.actionButtonActive,
                focusedElementId === 'show-all' && styles.actionButtonFocused,
              ]}>
              <Text style={styles.actionButtonText}>Show All Notifications</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            testID="notification-list"
            data={filteredNotifications}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            extraData={{
              focusedElementId,
              lastFocusedCardIndex,
              isMutating,
              focusTargetOverride,
            }}
            ListFooterComponent={
              hasMore ? (
                <View style={styles.loadMoreContainer}>
                  <TouchableOpacity
                    testID="notification-load-more-button"
                    disabled={isLoadingMore}
                    focusable={!isLoadingMore}
                    activeOpacity={1}
                    onFocus={() => {
                      setIsMenuExpanded(false);
                      setFocusedElementId('load-more');
                    }}
                    onPress={loadMore}
                    style={[
                      styles.actionButton,
                      focusedElementId === 'load-more' &&
                        styles.actionButtonFocused,
                      isLoadingMore && styles.actionButtonDisabled,
                    ]}>
                    <Text style={styles.actionButtonText}>
                      {isLoadingMore ? 'Loading more…' : 'Load More'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null
            }
          />
        )}
      </TVFocusGuideView>

      <NotificationConfirmDialog
        visible={confirmDialog !== null}
        title={
          confirmDialog?.kind === 'markAll'
            ? 'Mark All as Read'
            : 'Delete Notification'
        }
        message={
          confirmDialog?.kind === 'markAll'
            ? `Mark all ${unreadCount} unread notifications as read?`
            : `Delete "${confirmDialog?.notification.title ?? ''}"?`
        }
        confirmLabel={
          confirmDialog?.kind === 'markAll' ? 'Mark All Read' : 'Delete'
        }
        onConfirm={handleConfirmDialog}
        onCancel={() => {
          setConfirmDialog(null);
          if (confirmDialog?.kind === 'delete') {
            setFocusTargetOverride(`card-${lastFocusedCardIndex}`);
          } else {
            setFocusTargetOverride('mark-all');
          }
        }}
      />
    </ImageBackground>
  );
};
