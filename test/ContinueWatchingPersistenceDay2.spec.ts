/* global globalThis */
import {
  clearContinueWatchProgress,
  clearWatchProgressMemoryCache,
  fetchContinueWatchItems,
  saveContinueWatchProgress,
} from '../src/services/watchProgressService';
import {
  getContinueWatchingItems,
  validateAndPrepareResume,
} from '../src/features/continueWatching/services/continueWatchingService';
import {HomeContentItem} from '../src/data/home';
import {UserProfile} from '../src/profiles/types/Profile';
import {entitlementService} from '../src/services/entitlementService';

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

const uid = 'user-day2-123';
const token = 'test-id-token-day2';

const adultProfile: UserProfile = {
  id: 'profile-day2-adult',
  name: 'Alex',
  avatarId: 'avatar-1',
  isKids: false,
  createdAt: 1000,
  updatedAt: 1000,
};

const mockEpisode: HomeContentItem = {
  id: 'angel-one-ep-15',
  title: '11001001',
  genre: 'Sci-Fi',
  image: {uri: 'https://example.com/ep15.jpg'},
  videoUrl: 'https://example.com/ep15.mp4',
  contentType: 'episode',
  seriesId: 'series-angel-one',
  seasonNumber: 1,
  episodeNumber: 15,
} as HomeContentItem;

describe('Day 2 — Continue Watching Persistence, Throttling & Resume Validation', () => {
  let mockFetch: jest.Mock;
  let checkAccessSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    clearWatchProgressMemoryCache();
    mockStorage.clear();
    mockStorage.set(
      '@vegaott/auth-session',
      JSON.stringify({
        user: {uid},
        idToken: token,
      }),
    );

    mockFetch = jest.fn();
    (globalThis as any).fetch = mockFetch;

    checkAccessSpy = jest
      .spyOn(entitlementService, 'checkContentAccess')
      .mockReturnValue({
        state: 'entitled',
        isEntitled: true,
        message: '',
      });
  });

  afterEach(() => {
    checkAccessSpy.mockRestore();
    clearWatchProgressMemoryCache();
  });

  it('deduplicates redundant writes when position changes by less than 1 second', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    await saveContinueWatchProgress(adultProfile.id, mockEpisode, 500, 2760);
    await saveContinueWatchProgress(adultProfile.id, mockEpisode, 500.4, 2760);

    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Meaningful delta (> 1s) triggers a new write
    await saveContinueWatchProgress(adultProfile.id, mockEpisode, 520, 2760);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('enforces latest-update-wins when overlapping writes occur', async () => {
    let resolveFirst!: (val: any) => void;
    mockFetch
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
      )
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      });

    const p1 = saveContinueWatchProgress(adultProfile.id, mockEpisode, 100, 2760);
    // Flush microtasks so p1 enters mockFetch and is genuinely in-flight
    await new Promise((r) => setTimeout(r, 0));
    const p2 = saveContinueWatchProgress(adultProfile.id, mockEpisode, 200, 2760);
    const p3 = saveContinueWatchProgress(adultProfile.id, mockEpisode, 350, 2760);
    await new Promise((r) => setTimeout(r, 0));

    resolveFirst({ok: true, status: 200, json: async () => ({})});
    await Promise.all([p1, p2, p3]);

    // p1 executed immediately, p2 was superseded by p3 so only 2 PATCH calls occurred (100 and 350)
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const lastBody = JSON.parse(mockFetch.mock.calls[1][1].body);
    expect(lastBody.fields.currentTime.doubleValue).toBe(350);
  });

  it('persists and decodes episode metadata fields (contentType, seriesId, season, episode)', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    await saveContinueWatchProgress(adultProfile.id, mockEpisode, 690, 2760);

    const savedBody = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(savedBody.fields.contentType.stringValue).toBe('episode');
    expect(savedBody.fields.seriesId.stringValue).toBe('series-angel-one');
    expect(savedBody.fields.seasonNumber.integerValue).toBe('1');
    expect(savedBody.fields.episodeNumber.integerValue).toBe('15');

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        documents: [{fields: savedBody.fields}],
      }),
    });

    const items = await fetchContinueWatchItems(adultProfile.id);
    expect(items).toHaveLength(1);
    expect(items[0].contentType).toBe('episode');
    expect(items[0].seriesId).toBe('series-angel-one');
    expect(items[0].seasonNumber).toBe(1);
    expect(items[0].episodeNumber).toBe(15);
  });

  it('prevents cleared records from being resurrected by stale in-flight writes', async () => {
    let resolveFirst!: (val: any) => void;
    mockFetch
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
      )
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      });

    const p1 = saveContinueWatchProgress(adultProfile.id, mockEpisode, 400, 2760);
    await new Promise((r) => setTimeout(r, 0));
    const p2 = saveContinueWatchProgress(adultProfile.id, mockEpisode, 500, 2760);
    await clearContinueWatchProgress(adultProfile.id, mockEpisode.id);

    resolveFirst({ok: true, status: 200, json: async () => ({})});
    await Promise.all([p1, p2]);

    // p2 was invalidated by clearContinueWatchProgress and never fired
    expect(mockFetch).toHaveBeenCalledTimes(2); // p1 PATCH + DELETE
    expect(mockFetch.mock.calls[1][1].method).toBe('DELETE');
  });

  it('propagates HTTP and network errors via getContinueWatchingItems for Error State', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({error: {message: 'Service Unavailable'}}),
    });

    await expect(
      getContinueWatchingItems({
        profileId: adultProfile.id,
        activeProfile: adultProfile,
      }),
    ).rejects.toThrow('Service Unavailable');
  });

  it('validates and clamps resume position when saved position exceeds duration', () => {
    const result = validateAndPrepareResume(
      {
        id: 'interstellar',
        contentId: 'interstellar',
        contentType: 'movie',
        title: 'Interstellar',
        image: {uri: 'https://example.com/interstellar.jpg'},
        videoUrl: 'https://example.com/interstellar.mp4',
        progress: 0.9,
        progressPercent: 90,
        currentTime: 3800,
        duration: 3600,
        updatedAt: '2026-12-17T10:00:00.000Z',
        hasCatalogMatch: true,
        rawContent: {
          id: 'interstellar',
          title: 'Interstellar',
          image: {uri: 'https://example.com/interstellar.jpg'},
          videoUrl: 'https://example.com/interstellar.mp4',
        },
      },
      {activeProfile: adultProfile, userProfile: null},
    );

    expect(result.allowed).toBe(true);
    expect(result.routeParams?.seek).toBe(3599);
    expect(result.routeParams?.movie?.savedPositionSeconds).toBe(3599);
  });

  it('rejects zero or negative saved positions in validateAndPrepareResume', () => {
    const result = validateAndPrepareResume(
      {
        id: 'interstellar',
        contentId: 'interstellar',
        contentType: 'movie',
        title: 'Interstellar',
        image: {uri: 'https://example.com/interstellar.jpg'},
        videoUrl: 'https://example.com/interstellar.mp4',
        progress: 0.1,
        progressPercent: 10,
        currentTime: 0,
        duration: 3600,
        updatedAt: '2026-12-17T10:00:00.000Z',
        hasCatalogMatch: true,
        rawContent: {
          id: 'interstellar',
          title: 'Interstellar',
          image: {uri: 'https://example.com/interstellar.jpg'},
          videoUrl: 'https://example.com/interstellar.mp4',
        },
      },
      {activeProfile: adultProfile, userProfile: null},
    );

    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('invalid_position');
  });
});
