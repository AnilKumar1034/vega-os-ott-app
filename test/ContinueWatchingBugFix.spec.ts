/* global globalThis */
import {
  clearWatchProgressMemoryCache,
  fetchContinueWatchItems,
} from '../src/services/watchProgressService';
import {buildContinueWatchingList} from '../src/features/continueWatching/utils/continueWatchingMapper';
import {UserProfile} from '../src/profiles/types/Profile';

const mockStorage = new Map<string, string>();

jest.mock(
  '@amazon-devices/react-native-async-storage__async-storage/lib/commonjs/AsyncStorage.native',
  () => ({
    default: {
      getItem: jest.fn(async (key: string) => mockStorage.get(key) || null),
      setItem: jest.fn(async (key: string, value: string) => {
        mockStorage.set(key, value);
      }),
      removeItem: jest.fn(async (key: string) => {
        mockStorage.delete(key);
      }),
    },
  }),
);

const adultProfile: UserProfile = {
  id: 'profile-bugfix-1',
  name: 'Alex',
  avatarId: 'avatar-1',
  isKids: false,
  createdAt: 1000,
  updatedAt: 1000,
};

describe('Continue Watching Data Retrieval & Mapping Bug Fixes', () => {
  let mockFetch: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    clearWatchProgressMemoryCache();
    mockStorage.clear();
    mockStorage.set(
      '@vegaott/auth-session',
      JSON.stringify({
        user: {uid: 'user-bugfix'},
        idToken: 'token-bugfix',
      }),
    );
    mockFetch = jest.fn();
    (globalThis as any).fetch = mockFetch;
  });

  it('decodes legacy Firestore docs missing fields.contentId, using timestampValue, and 0-100 progress', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        documents: [
          {
            name: 'projects/demo/databases/(default)/documents/users/user-bugfix/profiles/profile-bugfix-1/continueWatching/interstellar',
            fields: {
              // No fields.contentId, no fields.title, 0-100 progress, timestampValue
              progress: {doubleValue: 45},
              currentTime: {doubleValue: 1620},
              duration: {doubleValue: 3600},
              updatedAt: {timestampValue: '2026-12-17T10:00:00.000Z'},
            },
          },
          {
            name: 'projects/demo/databases/(default)/documents/users/user-bugfix/profiles/profile-bugfix-1/continueWatching/angel-one-ep-15',
            fields: {
              // Missing progress field, computed from currentTime/duration
              currentTime: {doubleValue: 690},
              duration: {doubleValue: 2760},
              lastWatchedAt: {stringValue: '2026-12-17T12:00:00.000Z'},
            },
          },
        ],
      }),
    });

    const records = await fetchContinueWatchItems(adultProfile.id, {
      throwOnError: true,
    });

    expect(records).toHaveLength(2);
    expect(records[0].contentId).toBe('angel-one-ep-15');
    expect(records[0].progress).toBeCloseTo(0.25, 4);
    expect(records[1].contentId).toBe('interstellar');
    expect(records[1].progress).toBeCloseTo(0.45, 4);

    const mapped = buildContinueWatchingList(records, adultProfile);
    expect(mapped).toHaveLength(2);
    expect(mapped[0].contentId).toBe('angel-one-ep-15');
    expect(mapped[0].title).toBe('11001001');
    expect(mapped[0].contentType).toBe('episode');
    expect(mapped[1].contentId).toBe('interstellar');
    expect(mapped[1].title).toBe('Interstellar');
    expect(mapped[1].contentType).toBe('movie');
  });

  it('derives currentTime when legacy record has valid progress and duration but currentTime is 0', () => {
    const records = [
      {
        contentId: 'interstellar',
        title: 'Interstellar',
        progress: 0.5,
        currentTime: 0,
        duration: 3600,
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
    ];

    const mapped = buildContinueWatchingList(records, adultProfile);
    expect(mapped).toHaveLength(1);
    expect(mapped[0].currentTime).toBe(1800);
    expect(mapped[0].progressPercent).toBe(50);
  });
});
