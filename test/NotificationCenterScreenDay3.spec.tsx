/**
 * In-App Notification Center — Day 3 Screen, Navigation & D-pad Tests
 * LogiXstream Amazon Vega OS React Native Application
 */

import 'react-native';
import React from 'react';
import {act, fireEvent, render} from '@testing-library/react-native';
import {analyticsService} from '../src/analytics';
import {SideMenu} from '../src/components/molecules/SideMenu';
import {Routes} from '../src/constants/routes';
import {
  AppNotification,
  NotificationCenterScreen,
  notificationService,
} from '../src/features/notifications';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockDispatch = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    canGoBack: mockCanGoBack,
    dispatch: mockDispatch,
  }),
  useFocusEffect: jest.fn(),
}));

jest.mock('../src/context/authContext', () => ({
  useAuth: () => ({
    user: {uid: 'user_1', email: 'test@example.com'},
    userProfile: {uid: 'user_1', subscription: 'Premium'},
    loading: false,
  }),
}));

jest.mock('../src/profiles/hooks/useProfile', () => ({
  useProfile: () => ({
    activeProfile: {
      id: 'profile_1',
      name: 'Main',
      avatarId: 'avatar-1',
      isKids: false,
    },
    profiles: [],
  }),
}));

const sampleNotifications: AppNotification[] = [
  {
    id: 'n_ep_1',
    userId: 'user_1',
    profileId: 'profile_1',
    scope: 'PROFILE',
    type: 'NEW_EPISODE',
    status: 'UNREAD',
    title: 'Stranger Things — New Episode Available',
    message: 'Episode 5 is now available to watch.',
    contentId: 'st_ep5',
    contentType: 'EPISODE',
    actionType: 'OPEN_CONTENT',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'n_sub_1',
    userId: 'user_1',
    scope: 'USER',
    type: 'SUBSCRIPTION',
    status: 'UNREAD',
    title: 'Subscription Renewed',
    message: 'Your Premium plan has been renewed.',
    actionType: 'OPEN_SUBSCRIPTION',
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'n_rel_1',
    userId: 'user_1',
    profileId: 'profile_1',
    scope: 'PROFILE',
    type: 'NEW_RELEASE',
    status: 'READ',
    title: 'Angel One',
    message: 'Now streaming in 4K.',
    contentId: 'angel-one',
    contentType: 'MOVIE',
    actionType: 'NONE',
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    readAt: new Date().toISOString(),
  },
];

const renderAndFlush = async () => {
  const screen = render(<NotificationCenterScreen />);
  await act(async () => {
    await Promise.resolve();
  });
  return screen;
};

describe('NotificationCenterScreen (Day 3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(analyticsService, 'track').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows loading state initially and then renders populated notifications', async () => {
    let resolvePage!: (val: any) => void;
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePage = resolve;
          }),
      );
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);

    const screen = render(<NotificationCenterScreen />);
    expect(screen.getByTestId('notification-loading-state')).toBeTruthy();

    await act(async () => {
      resolvePage({items: sampleNotifications, hasMore: false});
      await Promise.resolve();
    });

    expect(screen.getByTestId('notification-list')).toBeTruthy();

    expect(screen.getByText('Notification Center')).toBeTruthy();
    expect(screen.getByText('Total: 3')).toBeTruthy();
    expect(screen.getByText('Unread: 2')).toBeTruthy();
    expect(screen.getByTestId('notification-unread-dot-n_ep_1')).toBeTruthy();
    expect(screen.getByTestId('notification-unread-dot-n_sub_1')).toBeTruthy();
    expect(screen.queryByTestId('notification-unread-dot-n_rel_1')).toBeNull();
  });

  it('renders empty state when no notifications exist', async () => {
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: [], hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(0);

    const screen = render(<NotificationCenterScreen />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('notification-empty-state')).toBeTruthy();
    expect(screen.getByText('No notifications yet')).toBeTruthy();
    expect(
      screen.getByText(
        'Your latest entertainment and account updates will appear here.',
      ),
    ).toBeTruthy();
  });

  it('renders error state and supports retry', async () => {
    const getPageSpy = jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest
      .spyOn(notificationService, 'getUnreadCount')
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(2);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-error-state')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByTestId('notification-retry-button'));
      await Promise.resolve();
    });

    expect(screen.getByTestId('notification-list')).toBeTruthy();
    expect(getPageSpy).toHaveBeenCalledTimes(2);
  });

  it('filters by category without extra Firestore fetches and handles filtered empty state', async () => {
    const getPageSpy = jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-list')).toBeTruthy();

    // Switch to Episodes
    fireEvent.press(screen.getByTestId('notification-category-EPISODES'));
    expect(screen.getByTestId('notification-card-n_ep_1')).toBeTruthy();
    expect(screen.queryByTestId('notification-card-n_sub_1')).toBeNull();

    // Switch to Watch Party (empty)
    fireEvent.press(screen.getByTestId('notification-category-WATCH_PARTY'));
    expect(screen.getByTestId('notification-filtered-empty-state')).toBeTruthy();
    expect(screen.getByText('No notifications in this category.')).toBeTruthy();

    // Return to All via Show All button
    fireEvent.press(screen.getByTestId('notification-show-all-button'));
    expect(screen.getByTestId('notification-card-n_ep_1')).toBeTruthy();
    expect(screen.getByTestId('notification-card-n_sub_1')).toBeTruthy();
    expect(getPageSpy).toHaveBeenCalledTimes(1);
  });

  it('marks unread notification as read, navigates for supported actions, and shows info for unsupported', async () => {
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);
    const markReadSpy = jest
      .spyOn(notificationService, 'markAsRead')
      .mockResolvedValue(undefined);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-list')).toBeTruthy();

    // Select unread subscription notification (supported action -> Subscription)
    await act(async () => {
      fireEvent.press(screen.getByTestId('notification-card-n_sub_1'));
    });

    expect(markReadSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Unread: 1')).toBeTruthy();
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Subscription, {
      sourceScreen: 'Notifications',
    });

    // Select already-read notification with NONE action -> no extra markAsRead, shows info banner
    await act(async () => {
      fireEvent.press(screen.getByTestId('notification-card-n_rel_1'));
    });
    expect(markReadSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('notification-info-banner')).toBeTruthy();
  });

  it('supports Mark All as Read via confirmation dialog', async () => {
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);
    const markAllSpy = jest
      .spyOn(notificationService, 'markAllAsRead')
      .mockResolvedValueOnce(undefined);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-list')).toBeTruthy();

    fireEvent.press(screen.getByTestId('notification-mark-all-button'));
    expect(screen.getByTestId('notification-confirm-dialog')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByTestId('notification-dialog-confirm'));
    });

    expect(markAllSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Unread: 0')).toBeTruthy();
  });

  it('supports deleting a notification and updates focus & unread count', async () => {
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);
    const deleteSpy = jest
      .spyOn(notificationService, 'deleteNotification')
      .mockResolvedValueOnce(undefined);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-list')).toBeTruthy();

    fireEvent.press(screen.getByTestId('notification-delete-n_ep_1'));
    expect(screen.getByTestId('notification-confirm-dialog')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByTestId('notification-dialog-confirm'));
    });

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('notification-card-n_ep_1')).toBeNull();
    expect(screen.getByText('Unread: 1')).toBeTruthy();
    // Focus recovers to nearest valid card (index 0)
    expect(
      screen.getByTestId('notification-card-n_sub_1').props.hasTVPreferredFocus,
    ).toBe(true);
  });

  it('supports pagination Load More without duplicates', async () => {
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({
        items: [sampleNotifications[0]],
        hasMore: true,
        nextCursor: 'cursor_1',
      })
      .mockResolvedValueOnce({
        items: [sampleNotifications[0], sampleNotifications[1]],
        hasMore: false,
      });
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-load-more-button')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByTestId('notification-load-more-button'));
      await Promise.resolve();
    });

    expect(screen.getByTestId('notification-card-n_ep_1')).toBeTruthy();
    expect(screen.getByTestId('notification-card-n_sub_1')).toBeTruthy();
    expect(screen.queryByTestId('notification-load-more-button')).toBeNull();
  });

  it('handles D-pad focus movement and BACK navigation', async () => {
    const {useTVEventHandler} = require('@amazon-devices/react-native-kepler');
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-list')).toBeTruthy();

    // Focus moves across categories and cards
    fireEvent(screen.getByTestId('notification-category-EPISODES'), 'focus');
    fireEvent(screen.getByTestId('notification-card-n_ep_1'), 'focus');

    // Trigger BACK key via NotificationCenterScreen's TV event handler
    const tvHandlers = useTVEventHandler.mock.calls.map((c: any) => c[0]);
    const screenBackHandler = tvHandlers.find((fn: any) =>
      fn?.toString?.().includes('canGoBack'),
    );
    expect(screenBackHandler).toBeDefined();
    act(() => {
      screenBackHandler({eventType: 'back', eventKeyAction: 0});
    });

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('registers Notifications entry in SideMenu', () => {
    const screen = render(
      <SideMenu
        activeRoute={Routes.Notifications}
        isExpanded={true}
        onMenuFocus={jest.fn()}
      />,
    );

    expect(screen.getByTestId('side-menu-Notifications')).toBeTruthy();
    expect(screen.getByTestId('side-menu-label-Notifications')).toBeTruthy();
    expect(screen.getByTestId('menu-icon-notifications')).toBeTruthy();
  });

  it('triggers action on remote SELECT event for focused notification card', async () => {
    const {useTVEventHandler} = require('@amazon-devices/react-native-kepler');
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);
    const markReadSpy = jest
      .spyOn(notificationService, 'markAsRead')
      .mockResolvedValue(undefined);

    const screen = await renderAndFlush();

    fireEvent(screen.getByTestId('notification-card-n_sub_1'), 'focus');

    const tvHandlers = useTVEventHandler.mock.calls.map((c: any) => c[0]);
    await act(async () => {
      for (const handler of tvHandlers) {
        handler?.({eventType: 'select', eventKeyAction: 0});
      }
      await Promise.resolve();
    });

    expect(markReadSpy).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Subscription, {
      sourceScreen: 'Notifications',
    });
  });

  it('loads dev-only mock notifications for UI preview when Load Demo Notifications is pressed', async () => {
    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: [], hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(0);

    const screen = await renderAndFlush();
    expect(screen.getByTestId('notification-load-demo-button')).toBeTruthy();

    fireEvent.press(screen.getByTestId('notification-load-demo-button'));

    expect(screen.getByTestId('notification-list')).toBeTruthy();
    expect(screen.getByText('Total: 8')).toBeTruthy();
    expect(screen.getByText('Unread: 6')).toBeTruthy();
  });

  it('prevents duplicate SELECT/OK navigation while async action resolution is in flight', async () => {
    const {useTVEventHandler} = require('@amazon-devices/react-native-kepler');
    const navModule = require('../src/features/notifications/services/notificationNavigation');

    let resolveNav!: (val: any) => void;
    const navSpy = jest
      .spyOn(navModule, 'resolveAndNavigateNotification')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveNav = resolve;
          }),
      );

    jest
      .spyOn(notificationService, 'getNotificationsPage')
      .mockResolvedValueOnce({items: sampleNotifications, hasMore: false});
    jest.spyOn(notificationService, 'getUnreadCount').mockResolvedValueOnce(2);
    const markReadSpy = jest
      .spyOn(notificationService, 'markAsRead')
      .mockResolvedValue(undefined);

    const screen = await renderAndFlush();
    fireEvent(screen.getByTestId('notification-card-n_sub_1'), 'focus');

    const tvHandlers = useTVEventHandler.mock.calls.map((c: any) => c[0]);
    await act(async () => {
      for (const handler of tvHandlers) {
        handler?.({eventType: 'select', eventKeyAction: 0});
      }
      for (const handler of tvHandlers) {
        handler?.({eventType: 'select', eventKeyAction: 0});
      }
    });

    expect(navSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveNav({
        success: true,
        routeName: Routes.Subscription,
        destinationCategory: 'subscription',
      });
      await Promise.resolve();
    });

    expect(markReadSpy).toHaveBeenCalledTimes(1);
  });
});
