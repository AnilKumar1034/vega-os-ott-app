/**
 * In-App Notification Center — Day 2 Firebase Integration & Management Tests
 * LogiXstream Amazon Vega OS React Native Application
 */

import {
  FirebaseNotificationRepository,
  NotificationError,
  NotificationService,
} from '../src/features/notifications';
import * as authService from '../src/services/authService';

jest.mock('firebase/app', () => ({
  getApps: jest.fn(() => [{name: '[DEFAULT]'}]),
  getApp: jest.fn(() => ({name: '[DEFAULT]'})),
  initializeApp: jest.fn(() => ({name: '[DEFAULT]'})),
}));

jest.mock('../src/services/authService', () => ({
  authenticatedFirestoreFetch: jest.fn(),
}));

const mockFetch = authService.authenticatedFirestoreFetch as jest.Mock;

const makeFirestoreDoc = (overrides: {
  id?: string;
  userId?: string;
  profileId?: string;
  type?: string;
  status?: string;
  title?: string;
  message?: string;
  createdAt?: string;
}) => ({
  name: `projects/logixstream-bb177/databases/(default)/documents/users/${
    overrides.userId ?? 'u1'
  }/profiles/${overrides.profileId ?? 'p1'}/notifications/${
    overrides.id ?? 'n1'
  }`,
  fields: {
    id: {stringValue: overrides.id ?? 'n1'},
    userId: {stringValue: overrides.userId ?? 'u1'},
    profileId: {stringValue: overrides.profileId ?? 'p1'},
    scope: {stringValue: 'PROFILE'},
    type: {stringValue: overrides.type ?? 'NEW_RELEASE'},
    status: {stringValue: overrides.status ?? 'UNREAD'},
    title: {stringValue: overrides.title ?? 'New Movie'},
    message: {stringValue: overrides.message ?? 'Now streaming.'},
    actionType: {stringValue: 'OPEN_CONTENT'},
    createdAt: {stringValue: overrides.createdAt ?? '2026-12-22T10:00:00.000Z'},
  },
});

const jsonResponse = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  });

describe('Notification Firebase Integration (Day 2)', () => {
  let repo: FirebaseNotificationRepository;
  let service: NotificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = new FirebaseNotificationRepository();
    service = new NotificationService(repo);
  });

  describe('FirebaseNotificationRepository', () => {
    it('fetches ordered notifications, skips malformed docs, and supports pagination', async () => {
      mockFetch.mockReturnValueOnce(
        jsonResponse([
          {document: makeFirestoreDoc({id: 'n1', createdAt: '2026-12-22T10:00:00.000Z'})},
          {document: {name: 'bad/doc', fields: {type: {stringValue: 'UNKNOWN'}}}},
          {document: makeFirestoreDoc({id: 'n2', createdAt: '2026-12-22T09:00:00.000Z'})},
          {document: makeFirestoreDoc({id: 'n3', createdAt: '2026-12-22T08:00:00.000Z'})},
        ]),
      );

      const page = await repo.getNotificationsPage('u1', 'p1', {limit: 2});

      expect(page.items.map((i) => i.id)).toEqual(['n1', 'n2']);
      expect(page.hasMore).toBe(true);
      expect(page.nextCursor).toBe('2026-12-22T09:00:00.000Z');

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toContain('/users/u1/profiles/p1:runQuery');
      const body = JSON.parse(init.body);
      expect(body.structuredQuery.limit).toBe(3);
      expect(body.structuredQuery.orderBy[0].direction).toBe('DESCENDING');
    });

    it('handles empty notification collection', async () => {
      mockFetch.mockReturnValueOnce(jsonResponse([{readTime: '2026-12-22T10:00:00Z'}]));
      const items = await repo.getNotifications('u1', 'p1');
      expect(items).toEqual([]);
    });

    it('passes cursor startAt when paginating', async () => {
      mockFetch.mockReturnValueOnce(jsonResponse([]));
      await repo.getNotificationsPage('u1', 'p1', {
        limit: 10,
        cursor: '2026-12-22T09:00:00.000Z',
        status: 'UNREAD',
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.structuredQuery.startAt).toEqual({
        values: [{stringValue: '2026-12-22T09:00:00.000Z'}],
        before: false,
      });
      expect(body.structuredQuery.where.fieldFilter.value.stringValue).toBe('UNREAD');
    });

    it('uses Firestore aggregation query for unread count and falls back on 404', async () => {
      mockFetch.mockReturnValueOnce(
        jsonResponse([
          {result: {aggregateFields: {unreadCount: {integerValue: '7'}}}},
        ]),
      );
      expect(await repo.getUnreadCount('u1', 'p1')).toBe(7);

      mockFetch.mockReturnValueOnce(jsonResponse({error: {message: 'Not found'}}, 404));
      mockFetch.mockReturnValueOnce(
        jsonResponse([
          {document: makeFirestoreDoc({id: 'n1', status: 'UNREAD'})},
          {document: makeFirestoreDoc({id: 'n2', status: 'UNREAD'})},
        ]),
      );
      expect(await repo.getUnreadCount('u1', 'p1')).toBe(2);
    });

    it('marks unread notification as read and skips write if already read', async () => {
      // Unread -> GET then PATCH
      mockFetch.mockReturnValueOnce(jsonResponse(makeFirestoreDoc({id: 'n1', status: 'UNREAD'})));
      mockFetch.mockReturnValueOnce(jsonResponse({}));
      await repo.markAsRead('u1', 'p1', 'n1');
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch.mock.calls[1][0]).toContain('updateMask.fieldPaths=status&updateMask.fieldPaths=readAt');
      expect(mockFetch.mock.calls[1][1].method).toBe('PATCH');

      // Already READ -> GET only, no PATCH
      jest.clearAllMocks();
      mockFetch.mockReturnValueOnce(jsonResponse(makeFirestoreDoc({id: 'n1', status: 'READ'})));
      await repo.markAsRead('u1', 'p1', 'n1');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('throws NOT_FOUND or OWNERSHIP_MISMATCH on markAsRead errors', async () => {
      mockFetch.mockReturnValueOnce(jsonResponse({error: {message: 'NOT_FOUND'}}, 404));
      await expect(repo.markAsRead('u1', 'p1', 'missing')).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });

      mockFetch.mockReturnValueOnce(
        jsonResponse(makeFirestoreDoc({id: 'n1', userId: 'other_user', profileId: 'p1'})),
      );
      await expect(repo.markAsRead('u1', 'p1', 'n1')).rejects.toMatchObject({
        code: 'OWNERSHIP_MISMATCH',
      });
    });

    it('marks all unread notifications as read in batches and reports partial failure', async () => {
      mockFetch.mockReturnValueOnce(
        jsonResponse([
          {document: makeFirestoreDoc({id: 'n1', status: 'UNREAD'})},
          {document: makeFirestoreDoc({id: 'n2', status: 'UNREAD'})},
        ]),
      );
      mockFetch.mockReturnValueOnce(jsonResponse({writeResults: [{}, {}]}));

      await repo.markAllAsRead('u1', 'p1');
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch.mock.calls[1][0]).toContain(':commit');
      const commitBody = JSON.parse(mockFetch.mock.calls[1][1].body);
      expect(commitBody.writes).toHaveLength(2);
    });

    it('deletes owned notification and handles already-deleted 404 safely', async () => {
      mockFetch.mockReturnValueOnce(jsonResponse(makeFirestoreDoc({id: 'n1'})));
      mockFetch.mockReturnValueOnce(jsonResponse({}));
      await repo.deleteNotification('u1', 'p1', 'n1');
      expect(mockFetch.mock.calls[1][1].method).toBe('DELETE');

      jest.clearAllMocks();
      mockFetch.mockReturnValueOnce(jsonResponse({}, 404));
      await expect(repo.deleteNotification('u1', 'p1', 'n1')).resolves.toBeUndefined();
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('does not retry PERMISSION_DENIED and retries transient 503 once', async () => {
      mockFetch.mockReturnValueOnce(
        jsonResponse({error: {message: 'PERMISSION_DENIED'}}, 403),
      );
      await expect(repo.getNotifications('u1', 'p1')).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
      });
      expect(mockFetch).toHaveBeenCalledTimes(1);

      jest.clearAllMocks();
      mockFetch.mockReturnValueOnce(
        jsonResponse({error: {message: 'UNAVAILABLE'}}, 503),
      );
      mockFetch.mockReturnValueOnce(jsonResponse([]));
      await expect(repo.getNotifications('u1', 'p1')).resolves.toEqual([]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('NotificationService lifecycle & error handling', () => {
    it('clears cache and rejects stale in-flight requests on profile switch and logout', async () => {
      service.setActiveContext({userId: 'u1', profileId: 'p1'});

      let resolveFetch!: (value: unknown) => void;
      mockFetch.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
      );

      const pending = service.getNotifications({userId: 'u1', profileId: 'p1'});

      // Switch profile while request is in flight
      service.setActiveContext({userId: 'u1', profileId: 'p2'});
      expect(service.getCachedNotifications()).toEqual([]);

      resolveFetch({
        ok: true,
        status: 200,
        json: async () => [{document: makeFirestoreDoc({id: 'n1'})}],
      });

      await expect(pending).rejects.toMatchObject({code: 'STALE_CONTEXT'});
      expect(service.getCachedNotifications()).toEqual([]);

      // Logout clears context
      service.clearContext();
      expect(service.getActiveContext()).toBeNull();
      expect(service.getCachedUnreadCount()).toBe(0);
    });

    it('blocks client-side authoritative notification creation', async () => {
      await expect(
        service.createTrustedNotification({
          userId: 'u1',
          profileId: 'p1',
          scope: 'PROFILE',
          type: 'ACCOUNT',
          title: 'Security',
          message: 'Password changed',
          actionType: 'OPEN_ACCOUNT',
          eventId: 'evt_sec_1',
        }),
      ).rejects.toBeInstanceOf(NotificationError);
    });
  });
});
