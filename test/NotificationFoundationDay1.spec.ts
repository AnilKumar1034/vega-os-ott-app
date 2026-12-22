/**
 * In-App Notification Center — Day 1 Foundation Unit & Architecture Tests
 * LogiXstream Amazon Vega OS React Native Application
 */

import * as firebaseApp from 'firebase/app';
import {analyticsService} from '../src/analytics';
import {firebaseConfig} from '../src/config/firebaseConfig';
import * as notificationsBarrel from '../src/features/notifications';
import {
  buildStableNotificationId,
  FirebaseNotificationRepository,
  getNotificationFirebaseApp,
  isNotificationAllowedForProfile,
  isNotificationExpired,
  isValidNotificationStatus,
  isValidNotificationType,
  mapFirestoreDocToNotification,
  mapNotificationToFirestoreDoc,
  NOTIFICATION_EVENT_MAPPINGS,
  NOTIFICATION_FIRESTORE_PATHS,
  notificationRepository,
  NotificationService,
  notificationService,
  toNotificationIsoString,
  validateNotificationAction,
  validateNotificationOwnership,
  validateNotificationPayload,
} from '../src/features/notifications';
import {
  DEV_ONLY_MOCK_NOTIFICATIONS,
  DevOnlyMockNotificationRepository,
} from '../src/features/notifications/mocks/notification.mock';

jest.mock('firebase/app', () => ({
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({name: '[DEFAULT]'})),
  initializeApp: jest.fn(() => ({name: '[DEFAULT]'})),
}));

describe('Notification Foundation (Day 1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Domain validation & types', () => {
    it('validates supported notification types and statuses', () => {
      expect(isValidNotificationType('NEW_RELEASE')).toBe(true);
      expect(isValidNotificationType('WATCH_PARTY_INVITATION')).toBe(true);
      expect(isValidNotificationType('SUBSCRIPTION')).toBe(true);
      expect(isValidNotificationType('UNKNOWN_TYPE')).toBe(false);
      expect(isValidNotificationType(123)).toBe(false);

      expect(isValidNotificationStatus('UNREAD')).toBe(true);
      expect(isValidNotificationStatus('READ')).toBe(true);
      expect(isValidNotificationStatus('ARCHIVED')).toBe(false);
    });

    it('rejects invalid notification payloads and sensitive metadata', () => {
      const result = validateNotificationPayload({
        id: 'bad/id',
        userId: '',
        scope: 'PROFILE',
        type: 'INVALID' as any,
        status: 'INVALID' as any,
        title: '',
        message: '   ',
        createdAt: 'not-a-date',
        metadata: {
          idToken: 'secret-jwt',
          drmLicenseKey: 'widevine-key',
        },
      });

      expect(result.isValid).toBe(false);
      expect(result.errors).toEqual(
        expect.arrayContaining([
          'Notification id must not contain "/"',
          'Missing or invalid userId',
          'Profile-scoped notification requires profileId',
          'Unsupported notification type: INVALID',
          'Unsupported notification status: INVALID',
          'Missing or empty title',
          'Missing or empty message',
          'Missing or invalid createdAt timestamp',
          'Sensitive metadata keys are not permitted: idToken, drmLicenseKey',
        ]),
      );
    });

    it('validates notification action payloads', () => {
      expect(validateNotificationAction(undefined).isValid).toBe(true);
      expect(
        validateNotificationAction({
          type: 'OPEN_CONTENT',
          contentId: 'movie_1',
          contentType: 'MOVIE',
        }).isValid,
      ).toBe(true);

      expect(
        validateNotificationAction({
          type: 'OPEN_CONTENT',
          contentId: '',
        }).isValid,
      ).toBe(false);

      expect(
        validateNotificationAction({
          type: 'JOIN_WATCH_PARTY',
        }).isValid,
      ).toBe(false);

      expect(
        validateNotificationAction({
          type: 'JOIN_WATCH_PARTY',
          roomCode: 'ABC123',
        }).isValid,
      ).toBe(true);

      expect(
        validateNotificationAction({
          type: 'BAD_ACTION' as any,
        }).isValid,
      ).toBe(false);
    });
  });

  describe('Firestore mapping & timestamps', () => {
    it('normalizes Firestore timestamps, ISO strings, and Date-like objects', () => {
      expect(toNotificationIsoString(undefined)).toBeUndefined();
      expect(toNotificationIsoString(null)).toBeUndefined();
      expect(toNotificationIsoString('invalid-date')).toBeUndefined();
      expect(toNotificationIsoString('2026-12-18T10:00:00.000Z')).toBe(
        '2026-12-18T10:00:00.000Z',
      );
      expect(
        toNotificationIsoString({seconds: 1700000000, nanoseconds: 0}),
      ).toBe(new Date(1700000000 * 1000).toISOString());
      expect(
        toNotificationIsoString({
          toDate: () => new Date('2026-12-18T12:00:00.000Z'),
        } as any),
      ).toBe('2026-12-18T12:00:00.000Z');
    });

    it('maps valid Firestore documents with missing optional fields safely', () => {
      const mapped = mapFirestoreDocToNotification('doc_1', {
        userId: 'user_1',
        profileId: 'profile_1',
        type: 'NEW_EPISODE',
        title: 'New Episode',
        message: 'Episode 4 is now available.',
        createdAt: {seconds: 1700000000, nanoseconds: 0},
      });

      expect(mapped).not.toBeNull();
      expect(mapped?.id).toBe('doc_1');
      expect(mapped?.scope).toBe('PROFILE');
      expect(mapped?.status).toBe('UNREAD');
      expect(mapped?.actionType).toBe('NONE');
      expect(mapped?.readAt).toBeUndefined();
      expect(mapped?.expiresAt).toBeUndefined();

      const serialized = mapNotificationToFirestoreDoc(mapped!);
      expect(serialized.readAt).toBeNull();
      expect(serialized.expiresAt).toBeNull();
    });

    it('returns null for unsupported notification types or missing required fields', () => {
      expect(
        mapFirestoreDocToNotification('doc_bad_type', {
          userId: 'user_1',
          profileId: 'profile_1',
          type: 'PROMO_SPAM',
          title: 'Sale',
          message: 'Buy now',
          createdAt: '2026-12-18T10:00:00.000Z',
        }),
      ).toBeNull();

      expect(
        mapFirestoreDocToNotification('doc_missing_profile', {
          userId: 'user_1',
          scope: 'PROFILE',
          type: 'NEW_RELEASE',
          title: 'New Movie',
          message: 'Watch now',
          createdAt: '2026-12-18T10:00:00.000Z',
        }),
      ).toBeNull();
    });

    it('builds deterministic Firestore-safe notification IDs', () => {
      const id1 = buildStableNotificationId({
        type: 'NEW_EPISODE',
        userId: 'User/1',
        profileId: 'Profile 2',
        entityId: 'series-101',
        dedupeKey: 's1e4',
      });
      const id2 = buildStableNotificationId({
        type: 'NEW_EPISODE',
        userId: 'User/1',
        profileId: 'Profile 2',
        entityId: 'series-101',
        dedupeKey: 's1e4',
      });

      expect(id1).toBe(id2);
      expect(id1).not.toContain('/');
      expect(id1).toBe('new_episode__user_1__profile_2__series-101__s1e4');
    });
  });

  describe('Profile ownership, expiration, and Kids restrictions', () => {
    it('enforces user and profile ownership isolation', () => {
      const profileNotif = {
        userId: 'u1',
        profileId: 'p1',
        scope: 'PROFILE' as const,
      };
      expect(validateNotificationOwnership(profileNotif, 'u1', 'p1')).toBe(true);
      expect(validateNotificationOwnership(profileNotif, 'u1', 'p2')).toBe(false);
      expect(validateNotificationOwnership(profileNotif, 'u2', 'p1')).toBe(false);

      const userNotif = {
        userId: 'u1',
        scope: 'USER' as const,
      };
      expect(validateNotificationOwnership(userNotif, 'u1', 'p2')).toBe(true);
      expect(validateNotificationOwnership(userNotif, 'u2', 'p2')).toBe(false);
    });

    it('filters out other profiles, expired items, and restricted types for Kids profiles', () => {
      const items = [
        {
          ...DEV_ONLY_MOCK_NOTIFICATIONS[0],
          id: 'n_valid',
          userId: 'u1',
          profileId: 'kids_p',
        },
        {
          ...DEV_ONLY_MOCK_NOTIFICATIONS[0],
          id: 'n_other_profile',
          userId: 'u1',
          profileId: 'adult_p',
        },
        {
          ...DEV_ONLY_MOCK_NOTIFICATIONS[0],
          id: 'n_expired',
          userId: 'u1',
          profileId: 'kids_p',
          expiresAt: '2020-01-01T00:00:00.000Z',
        },
        {
          ...DEV_ONLY_MOCK_NOTIFICATIONS[0],
          id: 'n_sub',
          userId: 'u1',
          scope: 'USER' as const,
          profileId: undefined,
          type: 'SUBSCRIPTION' as const,
        },
      ];

      expect(isNotificationAllowedForProfile({type: 'SUBSCRIPTION'}, true)).toBe(false);
      expect(isNotificationAllowedForProfile({type: 'NEW_RELEASE'}, true)).toBe(true);
      expect(isNotificationExpired('2020-01-01T00:00:00.000Z')).toBe(true);

      const filteredForKids = notificationService.filterForContext(items, {
        userId: 'u1',
        profileId: 'kids_p',
        isKidsProfile: true,
      });
      expect(filteredForKids.map((n) => n.id)).toEqual(['n_valid']);

      const filteredForAdult = notificationService.filterForContext(items, {
        userId: 'u1',
        profileId: 'kids_p',
        isKidsProfile: false,
      });
      expect(filteredForAdult.map((n) => n.id)).toEqual(['n_valid', 'n_sub']);
    });
  });

  describe('Architecture & integration checks', () => {
    it('reuses existing Firebase app instance without creating duplicates', () => {
      (firebaseApp.getApps as jest.Mock).mockReturnValueOnce([{name: '[DEFAULT]'}]);
      const existingApp = getNotificationFirebaseApp();
      expect(existingApp).toEqual({name: '[DEFAULT]'});
      expect(firebaseApp.getApp).toHaveBeenCalledTimes(1);
      expect(firebaseApp.initializeApp).not.toHaveBeenCalled();

      (firebaseApp.getApps as jest.Mock).mockReturnValueOnce([]);
      getNotificationFirebaseApp();
      expect(firebaseApp.initializeApp).toHaveBeenCalledWith(firebaseConfig);
    });

    it('reuses the centralized analyticsService singleton', () => {
      expect(notificationService.getAnalyticsService()).toBe(analyticsService);
    });

    it('constructs profile-scoped Firestore paths', () => {
      expect(NOTIFICATION_FIRESTORE_PATHS.profileNotifications('u1', 'p1')).toBe(
        'users/u1/profiles/p1/notifications',
      );
      expect(
        NOTIFICATION_FIRESTORE_PATHS.profileNotification('u1', 'p1', 'n1'),
      ).toBe('users/u1/profiles/p1/notifications/n1');
    });

    it('keeps production repository separate from dev-only mocks and avoids fake successes', async () => {
      expect(notificationRepository).toBeInstanceOf(
        FirebaseNotificationRepository,
      );
      expect(notificationRepository).not.toBeInstanceOf(
        DevOnlyMockNotificationRepository,
      );
      expect((notificationsBarrel as Record<string, unknown>).DEV_ONLY_MOCK_NOTIFICATIONS).toBeUndefined();
      expect((notificationsBarrel as Record<string, unknown>).DevOnlyMockNotificationRepository).toBeUndefined();

      await expect(
        notificationRepository.getNotifications('u1', 'p1'),
      ).rejects.toThrow('NOT_IMPLEMENTED_DAY_1');
      await expect(
        notificationRepository.getUnreadCount('u1', 'p1'),
      ).rejects.toThrow('NOT_IMPLEMENTED_DAY_1');
      await expect(
        notificationRepository.markAsRead('u1', 'p1', 'n1'),
      ).rejects.toThrow('NOT_IMPLEMENTED_DAY_1');
      await expect(
        notificationRepository.markAllAsRead('u1', 'p1'),
      ).rejects.toThrow('NOT_IMPLEMENTED_DAY_1');
    });

    it('guards DevOnlyMockNotificationRepository outside dev/test environments', () => {
      const originalDev = (globalThis as any).__DEV__;
      try {
        (globalThis as any).__DEV__ = false;
        expect(() => new DevOnlyMockNotificationRepository()).toThrow();
      } finally {
        (globalThis as any).__DEV__ = originalDev;
      }
    });

    it('defines event mappings for all planned notification sources', () => {
      expect(NOTIFICATION_EVENT_MAPPINGS.length).toBe(7);
      for (const entry of NOTIFICATION_EVENT_MAPPINGS) {
        expect(isValidNotificationType(entry.notificationType)).toBe(true);
      }
    });

    it('allows NotificationService delegation with an injected repository in tests', async () => {
      const mockRepo = new DevOnlyMockNotificationRepository();
      const svc = new NotificationService(mockRepo);
      const list = await svc.getNotifications({
        userId: 'dev_user_1',
        profileId: 'dev_profile_1',
      });
      expect(list.length).toBe(2);
      expect(await svc.getUnreadCount({
        userId: 'dev_user_1',
        profileId: 'dev_profile_1',
      })).toBe(1);
    });
  });
});
